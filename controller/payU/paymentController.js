const crypto = require('crypto');
const Company = require('../../models/company/Company');

// @desc    Initiate PayU Payment for Mobile App (Generate Hash & Calculate Final Amount)
// @route   POST /api/payment/create
// @access  Protected (Requires Token)
exports.initiatePayment = async (req, res) => {
    try {
        const company = await Company.findById(req.user.id);
        if (!company) {
            return res.status(404).json({ success: false, message: 'Company not found' });
        }

        // --- AMOUNT CALCULATION LOGIC ---
        const packageAmount = 149;
        const gstOnPackage = packageAmount * 0.18; // 26.82
        const subTotal = packageAmount + gstOnPackage; // 175.82

        // PG Charges: 2% of subTotal
        const pgCharge = subTotal * 0.02; // 3.5164
        // GST on PG Charge: 18% of PG Charge
        const gstOnPgCharge = pgCharge * 0.18; // 0.632952

        // Final Amount to be paid by user
        const finalAmount = (subTotal + pgCharge + gstOnPgCharge).toFixed(2); // "179.97"

        // Generate Unique Transaction ID
        const txnid = 'TXN_' + crypto.randomBytes(8).toString('hex');
        
        const key = process.env.PAYU_MERCHANT_KEY;
        const salt = process.env.PAYU_MERCHANT_SALT;
        const productinfo = 'Monthly Billing Subscription';
        const firstname = company.ownerName.split(' ')[0] || 'User';
        const email = company.email;
        const phone = company.phone;

        // Mobile SDKs ko SURL/FURL chahiye hote hain (Dummy URLs for mobile)
        const surl = 'https://kachabill.vvrmtechnologies.com/api/payment/dummy-success'; 
        const furl = 'https://kachabill.vvrmtechnologies.com/api/payment/dummy-failure';

        // Hash Generation Formula (PayU Standard)
        // format: key|txnid|amount|productinfo|firstname|email|||||||||||salt
        const hashString = `${key}|${txnid}|${finalAmount}|${productinfo}|${firstname}|${email}|||||||||||${salt}`;
        const hash = crypto.createHash('sha512').update(hashString).digest('hex');

        // Ye data hum Mobile App ko bhejenge
        res.status(200).json({
            success: true,
            message: 'Payment parameters generated successfully',
            data: {
                key,
                txnid,
                amount: finalAmount,
                productinfo,
                firstname,
                email,
                phone,
                surl,
                furl,
                hash, // Secured Hash for Mobile SDK
                // Breakdown bhi bhej dete hain taaki mobile app me receipt/UI pe dikha sakein
                breakdown: {
                    packageAmount: packageAmount.toFixed(2),
                    gstOnPackage: gstOnPackage.toFixed(2),
                    pgCharge: pgCharge.toFixed(2),
                    gstOnPgCharge: gstOnPgCharge.toFixed(2),
                    totalFinalAmount: finalAmount
                }
            }
        });

    } catch (error) {
        res.status(500).json({ success: false, message: error.message });
    }
};

// @desc    Verify Payment Success (Mobile App SDK callback hit karegi ise)
// @route   POST /api/payment/verify
// @access  Protected (Requires Token)
exports.verifyPayment = async (req, res) => {
    try {
        // Mobile SDK payment hone ke baad ye details return karti hai
        const { txnid, amount, productinfo, firstname, email, status, hash } = req.body;
        const salt = process.env.PAYU_MERCHANT_SALT;
        const key = process.env.PAYU_MERCHANT_KEY;

        // Security check: Verify Reverse Hash coming from PayU to prevent fake hits
        // formula: salt|status|||||||||||email|firstname|productinfo|amount|txnid|key
        const reverseHashString = `${salt}|${status}|||||||||||${email}|${firstname}|${productinfo}|${amount}|${txnid}|${key}`;
        const calculatedHash = crypto.createHash('sha512').update(reverseHashString).digest('hex');

        if (hash !== calculatedHash) {
            return res.status(400).json({ success: false, message: 'Invalid payment signature/hash! Security Breach.' });
        }

        if (status === 'success') {
            const company = await Company.findById(req.user.id);
            
            if (company) {
                // Subscription expiry date 30 days aage badha do
                const expiryDate = new Date();
                expiryDate.setDate(expiryDate.getDate() + 30);

                company.isPayment = true;
                company.subscriptionExpiry = expiryDate;
                company.lastTxnId = txnid;
                await company.save();

                return res.status(200).json({ 
                    success: true, 
                    message: 'Payment verified successfully. Subscription activated for 30 days.',
                    isPayment: true,
                    subscriptionExpiry: expiryDate
                });
            }
        }

        res.status(400).json({ success: false, message: 'Payment status is not success.' });
    } catch (error) {
        res.status(500).json({ success: false, message: error.message });
    }
};