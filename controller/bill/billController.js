const Bill = require('../../models/bill/Bill');
const Customer = require('../../models/customer/Customer');
const Item = require('../../models/items/Item');
const Transaction = require('../../models/transaction/Transaction');
const PDFDocument = require('pdfkit');
const fs = require('fs');
const mongoose = require('mongoose');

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

const getLogoBufferFromGridFS = (filename) => {
    return new Promise((resolve, reject) => {
        try {
            if (!filename || filename === 'default-logo.png') {
                return resolve(null);
            }
            const bucket = new mongoose.mongo.GridFSBucket(mongoose.connection.db, {
                bucketName: 'uploads' 
            });
            const downloadStream = bucket.openDownloadStreamByName(filename);
            const chunks = [];
            
            downloadStream.on('data', (chunk) => chunks.push(chunk));
            
            downloadStream.on('error', (err) => {
                console.log('Logo fetch error (File not found):', err.message);
                resolve(null); 
            });
            
            downloadStream.on('end', () => resolve(Buffer.concat(chunks)));
        } catch (error) {
            console.log('GridFS Connection Error:', error);
            resolve(null);
        }
    });
};

// @desc    Download Bill PDF (Premium HostBet Style Design with GridFS Logo)
// @route   GET /api/bills/:id/pdf
// @access  Protected
exports.downloadBillPDF = async (req, res) => {
    try {
        const bill = await Bill.findOne({ _id: req.params.id, company: req.user.id })
            .populate('company')
            .populate('customer');

        if (!bill) return res.status(404).json({ success: false, message: 'Bill not found' });

        const doc = new PDFDocument({ size: 'A4', margin: 50 });
        
        let buffers = [];
        doc.on('data', buffers.push.bind(buffers));
        
        doc.on('end', () => {
            let pdfData = Buffer.concat(buffers);
            let base64String = pdfData.toString('base64');

            return res.status(200).json({
                success: true,
                message: 'PDF generated successfully',
                base64: base64String
            });
        });

        // ==========================================
        // 🎨 1. TOP RIGHT RIBBON (PAID)
        // ==========================================
        if (bill.status === 'Paid') {
            doc.save();
            doc.fillColor('#8bc34a').polygon([450, 0], [595, 0], [595, 145]).fill();
            doc.translate(522, 72).rotate(45).fillColor('white').font('Helvetica-Bold').fontSize(22).text('PAID', -30, -10);
            doc.restore();
        }

        // ==========================================
        // 🏢 2. HEADER: LOGO & COMPANY DETAILS
        // ==========================================
        
        let logoBuffer = null;
        if (bill.company.logo) {
            logoBuffer = await getLogoBufferFromGridFS(bill.company.logo);
        }

        if (logoBuffer) {
            try {
                // Agar Logo mil gaya to image render karo
                doc.image(logoBuffer, 50, 40, { width: 70 }); 
            } catch (e) {
                doc.fillColor('#1a73e8').font('Helvetica-Bold').fontSize(26).text(bill.company.companyName.toUpperCase(), 50, 50);
            }
        } else {
            // Agar file nahi mili ya default hai to text dikhao
            doc.fillColor('#1a73e8').font('Helvetica-Bold').fontSize(26).text(bill.company.companyName.toUpperCase(), 50, 50);
        }

        // Company Address (Right Aligned)
        doc.fillColor('black').font('Helvetica-Bold').fontSize(12);
        doc.text(bill.company.companyName, 250, 45, { align: 'right' });
        
        doc.font('Helvetica').fontSize(9);
        const address = bill.company.address;
        if(address) {
            if(address.line1) doc.text(address.line1, { align: 'right' });
            if(address.line2) doc.text(address.line2, { align: 'right' });
            if(address.city || address.state) doc.text(`${address.city}, ${address.state} ${address.pincode}`, { align: 'right' });
            doc.text(address.country || 'India', { align: 'right' });
        }

        if(bill.company.phone) {
            doc.text(`Phone: ${bill.company.phone}`, { align: 'right' });
        }
        if(bill.company.email) {
            doc.text(`Email: ${bill.company.email}`, { align: 'right' });
        }
        if(bill.company.gstNumber) {
            doc.text(`GSTIN: ${bill.company.gstNumber}`, { align: 'right' });
        }

        // ==========================================
        // 📄 3. INVOICE INFO BLOCK
        // ==========================================
        doc.y = 130; 
        const bannerY = doc.y;
        
        // Draw Grey Box
        doc.rect(50, bannerY, 495, 65).fill('#f2f5f8');
        
        // Write text over the box
        doc.fillColor('#000000').font('Helvetica-Bold').fontSize(16).text(`Invoice #${bill.invoiceNumber}`, 60, bannerY + 10);
        
        const invoiceDateStr = new Date(bill.createdAt).toLocaleDateString('en-US', { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' });
        const dueDateStr = bill.dueDate ? new Date(bill.dueDate).toLocaleDateString('en-US', { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' }) : 'N/A';
        
        doc.font('Helvetica').fontSize(9);
        doc.text(`Invoice Date: ${invoiceDateStr}`, 60, bannerY + 35);
        doc.text(`Due Date: ${dueDateStr}`, 60, bannerY + 50);

        // ==========================================
        // 👤 4. INVOICED TO (CUSTOMER DETAILS)
        // ==========================================
        doc.y = bannerY + 95;
        doc.font('Helvetica-Bold').fontSize(11).text('Invoiced To');
        
        doc.font('Helvetica').fontSize(9);
        if(bill.customer.customerCompanyName) doc.text(bill.customer.customerCompanyName);
        doc.text(`ATTN: ${bill.customer.customerName}`);
        
        const custAddr = bill.customer.address;
        if(custAddr) {
            if(custAddr.line1) doc.text(custAddr.line1);
            if(custAddr.city) doc.text(`${custAddr.city}, ${custAddr.state}, ${custAddr.pincode}`);
            doc.text(custAddr.country || 'India');
        }

        // ==========================================
        // 📋 5. ITEMS TABLE
        // ==========================================
        doc.moveDown(2);
        let tableTop = doc.y;
        
        doc.rect(50, tableTop, 495, 20).fill('#f2f5f8');
        
        doc.fillColor('black').font('Helvetica-Bold').fontSize(9);
        doc.text('Description', 60, tableTop + 5);
        doc.text('Total', 450, tableTop + 5, { width: 85, align: 'right' });
        
        doc.moveTo(50, tableTop + 20).lineTo(545, tableTop + 20).strokeColor('#cccccc').stroke();

        let rowY = tableTop + 25;
        doc.font('Helvetica');
        
        bill.items.forEach(item => {
            // 🚨 FIX: Removed ₹ and used Rs. here
            const descText = `${item.itemName} (Qty: ${item.quantity} @ Rs. ${item.rate})`;
            doc.text(descText, 60, rowY);
            doc.text(`Rs. ${item.totalAmount.toFixed(2)} INR`, 450, rowY, { width: 85, align: 'right' });
            
            rowY += 20;
            doc.moveTo(50, rowY).lineTo(545, rowY).strokeColor('#eeeeee').stroke();
            rowY += 5;
        });

        // ==========================================
        // 💰 6. TOTALS / SUMMARY
        // ==========================================
        doc.rect(300, rowY, 245, 75).fill('#f2f5f8');
        doc.fillColor('black').font('Helvetica-Bold').fontSize(9);
        
        // 🚨 FIX: Removed ₹ and used Rs. everywhere
        doc.text('Sub Total', 310, rowY + 8, { width: 120, align: 'right' });
        doc.text(`Rs. ${bill.subTotal.toFixed(2)} INR`, 440, rowY + 8, { width: 95, align: 'right' });
        
        doc.text('GST Amount', 310, rowY + 25, { width: 120, align: 'right' });
        doc.text(`Rs. ${bill.totalGst.toFixed(2)} INR`, 440, rowY + 25, { width: 95, align: 'right' });
        
        doc.text('Credit / Paid', 310, rowY + 42, { width: 120, align: 'right' });
        doc.text(`Rs. ${(bill.amountPaid || 0).toFixed(2)} INR`, 440, rowY + 42, { width: 95, align: 'right' });

        doc.moveTo(300, rowY + 55).lineTo(545, rowY + 55).strokeColor('#cccccc').stroke();
        
        doc.text('Total', 310, rowY + 60, { width: 120, align: 'right' });
        doc.text(`Rs. ${bill.grandTotal.toFixed(2)} INR`, 440, rowY + 60, { width: 95, align: 'right' });

        // ==========================================
        // 💳 7. TRANSACTIONS TABLE
        // ==========================================
        doc.y = rowY + 110;
        doc.font('Helvetica-Bold').fontSize(11).text('Transactions');
        
        let transTop = doc.y + 5;
        
        doc.rect(50, transTop, 495, 20).fill('#f2f5f8');
        
        doc.fillColor('black').font('Helvetica-Bold').fontSize(9);
        doc.text('Transaction Date', 60, transTop + 5);
        doc.text('Gateway', 200, transTop + 5);
        doc.text('Transaction ID', 350, transTop + 5);
        doc.text('Amount', 450, transTop + 5, { width: 85, align: 'right' });
        
        doc.moveTo(50, transTop + 20).lineTo(545, transTop + 20).strokeColor('#cccccc').stroke();

        let transY = transTop + 25;
        doc.font('Helvetica').fontSize(9);
        
        if (bill.amountPaid > 0) {
            const payDate = new Date(bill.updatedAt).toLocaleDateString('en-US', { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' });
            
            doc.text(payDate, 60, transY, { width: 130 });
            doc.text(bill.paymentMode || 'Online', 200, transY, { width: 140 });
            doc.text(bill.lastTxnId || 'N/A', 350, transY, { width: 90 });
            // 🚨 FIX: Removed ₹ and used Rs. here
            doc.text(`Rs. ${bill.amountPaid.toFixed(2)} INR`, 450, transY, { width: 85, align: 'right' });
            
            transY += 20;
        } else {
            doc.text('No transactions found.', 60, transY);
            transY += 20;
        }

        doc.moveTo(50, transY).lineTo(545, transY).strokeColor('#cccccc').stroke();
        
        doc.rect(50, transY, 495, 20).fill('#f2f5f8');
        doc.fillColor('black').font('Helvetica-Bold');
        doc.text('Balance', 350, transY + 5, { width: 90, align: 'right' });
        // 🚨 FIX: Removed ₹ and used Rs. here
        doc.text(`Rs. ${bill.balanceDue.toFixed(2)} INR`, 450, transY + 5, { width: 85, align: 'right' });
        doc.moveTo(50, transY + 20).lineTo(545, transY + 20).strokeColor('#cccccc').stroke();

        // ==========================================
        // 🗓 8. FOOTER
        // ==========================================
        const generateDate = new Date().toLocaleDateString('en-US', { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' });
        doc.fontSize(8).font('Helvetica').fillColor('#888888');
        doc.text(`PDF Generated on ${generateDate}`, 50, 750, { align: 'center' });

        doc.end();

    } catch (error) {
        console.error("PDF Generate Error:", error);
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

// @desc    Delete a bill & reverse customer balance/transactions
// @route   DELETE /api/bills/:id
// @access  Protected
exports.deleteBill = async (req, res) => {
    try {
        const billId = req.params.id;
        const companyId = req.user.id;

        // 1. Find the bill
        const bill = await Bill.findOne({ _id: billId, company: companyId });
        if (!bill) {
            return res.status(404).json({ success: false, message: 'Bill not found' });
        }

        // 2. Reverse Customer's Balance Due
        if (bill.balanceDue > 0) {
            const customer = await Customer.findById(bill.customer);
            if (customer) {
                // Udhaar wapas kam karna hai (Reverse Logic)
                if (customer.balanceType === 'To Receive' || customer.balanceType === 'Zero') {
                    customer.openingBalance -= bill.balanceDue;
                    if (customer.openingBalance < 0) {
                        customer.openingBalance = Math.abs(customer.openingBalance);
                        customer.balanceType = 'To Pay'; // Agar minus me gaya to hume use paise dene hain
                    }
                } else if (customer.balanceType === 'To Pay' || customer.balanceType === 'Advance') {
                    customer.openingBalance += bill.balanceDue;
                    customer.balanceType = 'To Pay';
                }
                await customer.save();
            }
        }

        // 3. Delete associated Ledger Transactions
        await Transaction.deleteMany({ referenceId: billId, company: companyId });

        // 4. Finally, Delete the Bill
        await Bill.findByIdAndDelete(billId);

        res.status(200).json({
            success: true,
            message: 'Bill and associated transactions deleted successfully'
        });
    } catch (error) {
        res.status(500).json({ success: false, message: error.message });
    }
};

// @desc    Update/Edit a bill
// @route   PUT /api/bills/:id
// @access  Protected
exports.updateBill = async (req, res) => {
    try {
        const billId = req.params.id;
        const companyId = req.user.id;
        const { items, amountPaid, paymentMode, dueDate } = req.body;

        // 1. Find the old bill
        const oldBill = await Bill.findOne({ _id: billId, company: companyId });
        if (!oldBill) {
            return res.status(404).json({ success: false, message: 'Bill not found' });
        }

        const customerId = oldBill.customer;

        // 2. Reverse the old bill's impact on Customer Balance
        const customer = await Customer.findById(customerId);
        if (customer && oldBill.balanceDue > 0) {
            if (customer.balanceType === 'To Receive' || customer.balanceType === 'Zero') {
                customer.openingBalance -= oldBill.balanceDue;
                if (customer.openingBalance < 0) {
                    customer.openingBalance = Math.abs(customer.openingBalance);
                    customer.balanceType = 'To Pay';
                }
            } else if (customer.balanceType === 'To Pay' || customer.balanceType === 'Advance') {
                customer.openingBalance += oldBill.balanceDue;
                customer.balanceType = 'To Pay';
            }
        }

        // 3. Delete old Transactions associated with this bill
        await Transaction.deleteMany({ referenceId: billId, company: companyId });

        // 4. Calculate NEW items and totals
        let subTotal = 0;
        let totalGst = 0;
        const billItems = [];

        if (items && items.length > 0) {
            for (let i = 0; i < items.length; i++) {
                const reqItem = items[i];
                const dbItem = await Item.findById(reqItem.itemId || reqItem.item);
                if (!dbItem) continue;

                const quantity = reqItem.quantity;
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
        } else {
            return res.status(400).json({ success: false, message: 'Items cannot be empty' });
        }

        const grandTotal = subTotal + totalGst;
        const paid = amountPaid !== undefined ? amountPaid : oldBill.amountPaid;
        const balanceDue = grandTotal - paid;

        let status = 'Unpaid';
        if (paid >= grandTotal) status = 'Paid';
        else if (paid > 0) status = 'Partial';

        // 5. Apply NEW impact to Customer Balance
        if (customer && balanceDue > 0) {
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

        // 6. Create NEW Ledger Transactions for the updated bill
        await Transaction.create({
            company: companyId,
            customer: customerId,
            txnType: 'DEBIT',
            amount: grandTotal,
            description: `Updated Invoice #${oldBill.invoiceNumber}`,
            referenceId: billId
        });

        if (paid > 0) {
            await Transaction.create({
                company: companyId,
                customer: customerId,
                txnType: 'CREDIT',
                amount: paid,
                description: `Payment Received via ${paymentMode || oldBill.paymentMode}`,
                referenceId: billId
            });
        }

        // 7. Update Bill Record
        oldBill.items = billItems;
        oldBill.subTotal = subTotal;
        oldBill.totalGst = totalGst;
        oldBill.grandTotal = grandTotal;
        oldBill.amountPaid = paid;
        oldBill.balanceDue = balanceDue;
        oldBill.paymentMode = paid > 0 ? (paymentMode || oldBill.paymentMode) : 'Unpaid';
        oldBill.status = status;
        if (dueDate) oldBill.dueDate = dueDate;

        await oldBill.save();

        res.status(200).json({
            success: true,
            message: 'Bill updated successfully',
            data: oldBill
        });

    } catch (error) {
        res.status(500).json({ success: false, message: error.message });
    }
};

// @desc    Get single bill by ID
// @route   GET /api/bills/:id
// @access  Protected
exports.getBillById = async (req, res) => {
    try {
        const billId = req.params.id;
        const companyId = req.user.id;

        // Bill dhundo aur sath me Customer ki details bhi le aao
        const bill = await Bill.findOne({ _id: billId, company: companyId })
            .populate('customer', 'customerName customerCompanyName phone email address balanceType openingBalance');

        if (!bill) {
            return res.status(404).json({ success: false, message: 'Bill not found' });
        }

        res.status(200).json({
            success: true,
            data: bill
        });
    } catch (error) {
        res.status(500).json({ success: false, message: error.message });
    }
};