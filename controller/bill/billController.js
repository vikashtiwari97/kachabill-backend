const Bill = require('../../models/bill/Bill');
const Customer = require('../../models/customer/Customer');
const Item = require('../../models/items/Item');
const Transaction = require('../../models/transaction/Transaction'); // Yahan Transaction model import kiya hai
const PDFDocument = require('pdfkit');
const fs = require('fs');

// @desc    Create a new bill & update customer balance
// @route   POST /api/bills/create
// @access  Protected
exports.createBill = async (req, res) => {
    try {
        const { customerId, items, amountPaid, paymentMode, dueDate } = req.body;

        if (!customerId || !items || items.length === 0) {
            return res.status(400).json({ success: false, message: 'Customer and items are required' });
        }

        let subTotal = 0;
        let totalGst = 0;
        const billItems = [];

        // 1. Calculate items and totals securely on backend
        for (let i = 0; i < items.length; i++) {
            const reqItem = items[i];
            const dbItem = await Item.findById(reqItem.itemId);

            if (!dbItem) continue;

            const quantity = reqItem.quantity;
            // Use requested rate or fallback to DB salesPrice
            const rate = reqItem.rate || dbItem.salesPrice; 
            const gstRate = reqItem.gstRate !== undefined ? reqItem.gstRate : dbItem.gstRate;

            const taxableAmount = quantity * rate;
            const gstAmount = (taxableAmount * gstRate) / 100;
            const totalAmount = taxableAmount + gstAmount;

            subTotal += taxableAmount;
            totalGst += gstAmount;

            billItems.push({
                item: dbItem._id,
                itemName: dbItem.itemName,
                quantity,
                rate,
                gstRate,
                taxableAmount,
                gstAmount,
                totalAmount
            });
        }

        const grandTotal = subTotal + totalGst;
        const paid = amountPaid || 0;
        const balanceDue = grandTotal - paid;

        let status = 'Unpaid';
        if (paid >= grandTotal) status = 'Paid';
        else if (paid > 0) status = 'Partial';

        // Generate Invoice Number (e.g., INV-123456)
        const invoiceNumber = 'INV-' + Math.floor(100000 + Math.random() * 900000);

        // 2. Create the Bill
        const bill = await Bill.create({
            company: req.user.id,
            customer: customerId,
            invoiceNumber,
            dueDate,
            items: billItems,
            subTotal,
            totalGst,
            grandTotal,
            amountPaid: paid,
            balanceDue,
            paymentMode: paid > 0 ? paymentMode : 'Unpaid',
            status
        });

        // 3. Update Customer's Closing Balance
        if (balanceDue > 0) {
            const customer = await Customer.findById(customerId);
            if (customer) {
                // Agar pehle se To Pay tha, ya To Receive tha us hisaab se logic
                if (customer.balanceType === 'To Receive' || customer.balanceType === 'Zero') {
                    customer.openingBalance += balanceDue;
                    customer.balanceType = 'To Receive';
                } else if (customer.balanceType === 'To Pay' || customer.balanceType === 'Advance') {
                    customer.openingBalance -= balanceDue;
                    if (customer.openingBalance < 0) {
                        customer.openingBalance = Math.abs(customer.openingBalance);
                        customer.balanceType = 'To Receive';
                    }
                }
                await customer.save();
            }
        }

        // ==========================================
        // 4. Create Ledger Transactions (NEWLY ADDED)
        // ==========================================
        
        // A. Pura bill amount Debit (Udhaar) me dalenge
        await Transaction.create({
            company: req.user.id,
            customer: customerId,
            txnType: 'DEBIT',
            amount: grandTotal,
            description: `Invoice #${invoiceNumber}`,
            referenceId: bill._id
        });

        // B. Agar customer ne turant kuch payment di hai, to use Credit me dalenge
        if (paid > 0) {
            await Transaction.create({
                company: req.user.id,
                customer: customerId,
                txnType: 'CREDIT',
                amount: paid,
                description: `Payment Received via ${paymentMode}`,
                referenceId: bill._id
            });
        }
        // ==========================================

        res.status(201).json({
            success: true,
            message: 'Bill generated successfully',
            data: bill
        });
    } catch (error) {
        res.status(500).json({ success: false, message: error.message });
    }
};

// @desc    Download Bill PDF
// @route   GET /api/bills/:id/pdf
// @access  Protected
exports.downloadBillPDF = async (req, res) => {
    try {
        const bill = await Bill.findOne({ _id: req.params.id, company: req.user.id })
            .populate('company')
            .populate('customer');

        if (!bill) return res.status(404).json({ success: false, message: 'Bill not found' });

        const doc = new PDFDocument({ margin: 50 });
        
        // 🚨 NAYA LOGIC: PDF ko direct response me bhejane ke bajaye Memory me save karenge
        let buffers = [];
        doc.on('data', buffers.push.bind(buffers));
        
        doc.on('end', () => {
            let pdfData = Buffer.concat(buffers);
            let base64String = pdfData.toString('base64'); // Backend me hi Base64 bana liya

            // JSON format me bhejenge
            return res.status(200).json({
                success: true,
                message: 'PDF generated successfully',
                base64: base64String
            });
        });

        // --- PDF Layout Design (Aapka Same UI Code) ---
        // Header
        doc.fontSize(20).text(bill.company.companyName, { align: 'left' });
        doc.fontSize(10).text(bill.company.address || 'Company Address', { align: 'left' });
        
        if(bill.status === 'Paid') {
            doc.fillColor('green').fontSize(25).text('PAID', 400, 50, { align: 'right', angle: -20 });
            doc.fillColor('black'); // reset
        }

        doc.moveDown(3);
        
        // Invoice Info
        doc.fontSize(16).text(`Invoice #${bill.invoiceNumber}`);
        doc.fontSize(10).text(`Invoice Date: ${new Date(bill.createdAt).toDateString()}`);
        if(bill.dueDate) doc.text(`Due Date: ${new Date(bill.dueDate).toDateString()}`);
        
        doc.moveDown();
        
        // Customer Info
        doc.fontSize(12).text('Invoiced To:');
        doc.fontSize(10).text(bill.customer.customerName);
        if(bill.customer.customerCompanyName) doc.text(bill.customer.customerCompanyName);
        doc.text(bill.customer.phone);
        
        doc.moveDown(2);

        // Table Header
        let y = doc.y;
        doc.fontSize(10).text('Description', 50, y);
        doc.text('Qty', 250, y);
        doc.text('Rate', 300, y);
        doc.text('GST', 380, y);
        doc.text('Total', 450, y);
        doc.moveTo(50, y + 15).lineTo(550, y + 15).stroke();

        // Table Items
        let yPos = y + 25;
        bill.items.forEach(item => {
            doc.text(item.itemName, 50, yPos);
            doc.text(item.quantity.toString(), 250, yPos);
            doc.text(item.rate.toString(), 300, yPos);
            doc.text(item.gstRate + '%', 380, yPos);
            doc.text(item.totalAmount.toString(), 450, yPos);
            yPos += 20;
        });

        doc.moveTo(50, yPos).lineTo(550, yPos).stroke();
        yPos += 15;

        // Totals
        doc.text('Sub Total:', 380, yPos);
        doc.text(`Rs. ${bill.subTotal.toFixed(2)}`, 450, yPos);
        yPos += 20;
        
        if (bill.totalGst > 0) {
            doc.text('Total GST:', 380, yPos);
            doc.text(`Rs. ${bill.totalGst.toFixed(2)}`, 450, yPos);
            yPos += 20;
        }

        doc.fontSize(12).text('Grand Total:', 380, yPos);
        doc.text(`Rs. ${bill.grandTotal.toFixed(2)}`, 450, yPos);
        yPos += 25;

        // Payment Info
        doc.fontSize(10).text(`Amount Paid: Rs. ${bill.amountPaid} (${bill.paymentMode})`, 380, yPos);
        yPos += 15;
        doc.text(`Balance Due: Rs. ${bill.balanceDue}`, 380, yPos);

        doc.end();

    } catch (error) {
        res.status(500).json({ success: false, message: error.message });
    }
};

// @desc    Get all bills
// @route   GET /api/bills/get-all
// @access  Protected
exports.getCompanyBills = async (req, res) => {
    try {
        const bills = await Bill.find({ company: req.user.id }).populate('customer', 'customerName customerCompanyName').sort({ createdAt: -1 });
        res.status(200).json({ success: true, count: bills.length, data: bills });
    } catch (error) {
        res.status(500).json({ success: false, message: error.message });
    }
};