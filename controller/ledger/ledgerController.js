const Transaction = require('../../models/transaction/Transaction');
const Customer = require('../../models/customer/Customer');

// @desc    Get Customer Ledger (Khata) for a Financial Year
// @route   POST /api/ledger/customer
// @access  Protected
exports.getCustomerLedger = async (req, res) => {
    try {
        const { customerId, startDate, endDate } = req.body;

        if (!customerId || !startDate || !endDate) {
            return res.status(400).json({ success: false, message: 'Customer ID, Start Date, and End Date are required' });
        }

        // 1. Verify Customer belongs to this Company
        const customer = await Customer.findOne({ _id: customerId, company: req.user.id });
        if (!customer) {
            return res.status(404).json({ success: false, message: 'Customer not found or unauthorized' });
        }

        const start = new Date(startDate);
        const end = new Date(endDate);
        // Ensure end date includes the whole day
        end.setHours(23, 59, 59, 999);

        // 2. Calculate Opening Balance BEFORE the startDate
        // Customer ka default opening balance lenge pehle
        let runningBalance = 0;
        if (customer.balanceType === 'To Receive') {
            runningBalance = customer.openingBalance; // Plus
        } else if (customer.balanceType === 'To Pay' || customer.balanceType === 'Advance') {
            runningBalance = -customer.openingBalance; // Minus
        }

        // startDate se pehle ke saare transactions fetch karo opening balance adjust karne ke liye
        const pastTransactions = await Transaction.find({
            company: req.user.id,
            customer: customerId,
            txnDate: { $lt: start }
        });

        pastTransactions.forEach(txn => {
            if (txn.txnType === 'DEBIT') {
                runningBalance += txn.amount; // Bill bana tha, udhaar badha
            } else if (txn.txnType === 'CREDIT') {
                runningBalance -= txn.amount; // Payment aayi thi, udhaar kam hua
            }
        });

        const calculatedOpeningBalance = runningBalance;

        // 3. Fetch Transactions WITHIN the specified Financial Year / Date Range
        const currentTransactions = await Transaction.find({
            company: req.user.id,
            customer: customerId,
            txnDate: { $gte: start, $lte: end }
        }).sort({ txnDate: 1 }); // Purane se naye ki taraf sort

        // 4. Format Ledger with Running Balance per transaction
        const ledgerEntries = [];
        
        currentTransactions.forEach(txn => {
            if (txn.txnType === 'DEBIT') {
                runningBalance += txn.amount;
            } else if (txn.txnType === 'CREDIT') {
                runningBalance -= txn.amount;
            }

            ledgerEntries.push({
                _id: txn._id,
                date: txn.txnDate,
                description: txn.description,
                type: txn.txnType,
                debitAmount: txn.txnType === 'DEBIT' ? txn.amount : 0,
                creditAmount: txn.txnType === 'CREDIT' ? txn.amount : 0,
                balanceAfterTxn: runningBalance
            });
        });

        res.status(200).json({
            success: true,
            data: {
                customerName: customer.customerName,
                financialYear: { start: start.toDateString(), end: end.toDateString() },
                openingBalance: calculatedOpeningBalance,
                closingBalance: runningBalance,
                transactions: ledgerEntries
            }
        });
    } catch (error) {
        res.status(500).json({ success: false, message: error.message });
    }
};

// @desc    Get All Ledgers for List Screen
// @route   GET /api/ledger/get-all
// @access  Protected
exports.getAllLedgers = async (req, res) => {
    try {
        // Company ke saare customers nikal lo
        const customers = await Customer.find({ company: req.user.id }).sort({ updatedAt: -1 });

        // List format banaiye
        const ledgerData = customers.map(cust => {
            let currentBalance = 0;
            
            // "To Receive" (Hamein paise lene hain) -> Plus balance
            if (cust.balanceType === 'To Receive') {
                currentBalance = cust.openingBalance;
            } 
            // "To Pay" (Hamein paise dene hain) -> Minus balance
            else if (cust.balanceType === 'To Pay' || cust.balanceType === 'Advance') {
                currentBalance = -Math.abs(cust.openingBalance);
            }

            return {
                _id: cust._id,
                customer: {
                    _id: cust._id,
                    customerName: cust.customerName
                },
                balance: currentBalance,
                lastTransactionDate: cust.updatedAt // Aakhri transaction/update ki date
            };
        });

        res.status(200).json({
            success: true,
            data: ledgerData
        });

    } catch (error) {
        console.error("Get All Ledgers Error:", error);
        res.status(500).json({ success: false, message: error.message });
    }
};