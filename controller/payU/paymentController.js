const crypto = require('crypto');
const Company = require('../../models/company/Company');
const axios = require('axios');

// @desc    Initiate PayU Payment for Mobile App (Generate Hash & Calculate Final Amount)
// @route   POST /api/payment/create
// @access  Protected (Requires Token)
exports.initiatePayment = async (req, res , next) => {
    console.log("\n========== [PAYU-INIT] START ==========");
    try {
        console.log(`[PAYU-INIT] Request received from User ID: ${req.user.id}`);
        
        const company = await Company.findById(req.user.id);
        if (!company) {
            console.log("[PAYU-INIT] ERROR: Company not found in database.");
            return res.status(404).json({ success: false, message: 'Company not found' });
        }

        // --- AMOUNT CALCULATION LOGIC ---
        const packageAmount = 149;
        const gstOnPackage = packageAmount * 0.18; 
        const subTotal = packageAmount + gstOnPackage; 

        // PG Charges: 2% of subTotal
        const pgCharge = subTotal * 0.02; 
        // GST on PG Charge: 18% of PG Charge
        const gstOnPgCharge = pgCharge * 0.18; 

        // Final Amount to be paid by user
        const finalAmount = (subTotal + pgCharge + gstOnPgCharge).toFixed(2);
        console.log(`[PAYU-INIT] Calculated Final Amount: ₹${finalAmount}`);

        // Generate Unique Transaction ID
        const txnid = 'TXN_' + crypto.randomBytes(8).toString('hex');
        console.log(`[PAYU-INIT] Generated TXN ID: ${txnid}`);
        
        const key = process.env.PAYU_MERCHANT_KEY;
        const salt = process.env.PAYU_MERCHANT_SALT;
        const productinfo = 'Monthly Billing Subscription';
        const firstname = company.ownerName.split(' ')[0] || 'User';
        const email = company.email;
        const phone = company.phone;

        const surl = 'https://kachabill.vvrmtechnologies.com/api/payment/dummy-success'; 
        const furl = 'https://kachabill.vvrmtechnologies.com/api/payment/dummy-failure';

        // Hash Generation Formula (PayU Standard)
        const hashString = `${key}|${txnid}|${finalAmount}|${productinfo}|${firstname}|${email}|||||||||||${salt}`;
        console.log(`[PAYU-INIT] Hash String Prepared: ${hashString.replace(salt, '***SALT***')}`); // Salt hide kar diya log me security ke liye
        
        const hash = crypto.createHash('sha512').update(hashString).digest('hex');
        console.log(`[PAYU-INIT] Final Hash Generated: ${hash}`);

        const responseData = {
            key,
            txnid,
            amount: finalAmount,
            productinfo,
            firstname,
            email,
            phone,
            surl,
            furl,
            hash, 
            breakdown: {
                packageAmount: packageAmount.toFixed(2),
                gstOnPackage: gstOnPackage.toFixed(2),
                pgCharge: pgCharge.toFixed(2),
                gstOnPgCharge: gstOnPgCharge.toFixed(2),
                totalFinalAmount: finalAmount
            }
        };

        console.log("[PAYU-INIT] Sending success response to frontend.");
        console.log("========== [PAYU-INIT] END ==========\n");

        res.status(200).json({
            success: true,
            message: 'Payment parameters generated successfully',
            data: responseData
        });

    } catch (error) {
        console.error("[PAYU-INIT] CATCH ERROR:", error);
        res.status(500).json({ success: false, message: error.message });
    }
};


// @desc    Verify Payment Success (Mobile App sirf txnid bhegi)
// @route   POST /api/payment/verify
// @access  Protected (Requires Token)
exports.verifyPayment = async (req, res , next) => {
    console.log("\n========== [PAYU-VERIFY] START ==========");
    try {
        const { txnid } = req.body;
        console.log(`[PAYU-VERIFY] Received TXN ID from frontend: ${txnid}`);

        if (!txnid) {
            console.log("[PAYU-VERIFY] ERROR: TXN ID is missing in request.");
            return res.status(400).json({ success: false, message: 'Transaction ID is missing' });
        }

        const key = process.env.PAYU_MERCHANT_KEY;
        const salt = process.env.PAYU_MERCHANT_SALT;

        // Formula: key|command|var1|salt
        const command = 'verify_payment';
        const hashString = `${key}|${command}|${txnid}|${salt}`;
        const hash = crypto.createHash('sha512').update(hashString).digest('hex');

        console.log(`[PAYU-VERIFY] Verification Hash Generated`);

        const params = new URLSearchParams();
        params.append('key', key);
        params.append('command', command);
        params.append('var1', txnid);
        params.append('hash', hash);

        // TEST MODE URL: 'https://test.payu.in/merchant/postservice.php?form=2'
        // PROD MODE URL: 'https://info.payu.in/merchant/postservice.php?form=2'
        const payuUrl = 'https://test.payu.in/merchant/postservice.php?form=2'; 
        
        console.log(`[PAYU-VERIFY] Making API call to PayU server: ${payuUrl}`);
        
        const payuResponse = await axios.post(payuUrl, params, {
            headers: { 'Content-Type': 'application/x-www-form-urlencoded' }
        });

        const payuData = payuResponse.data;
        console.log(`[PAYU-VERIFY] Response received from PayU:`, JSON.stringify(payuData));

        if (payuData.status === 1 && payuData.transaction_details && payuData.transaction_details[txnid]) {
            const txnStatus = payuData.transaction_details[txnid].status;
            console.log(`[PAYU-VERIFY] Extracted Transaction Status: ${txnStatus}`);
            
            if (txnStatus === 'success') {
                const company = await Company.findById(req.user.id);
                
                if (company) {
                    const expiryDate = new Date();
                    expiryDate.setDate(expiryDate.getDate() + 30);

                    company.isPayment = true;
                    company.subscriptionExpiry = expiryDate;
                    company.lastTxnId = txnid;
                    await company.save();

                    console.log(`[PAYU-VERIFY] DB Updated. User subscription extended to: ${expiryDate}`);
                    console.log("========== [PAYU-VERIFY] END (SUCCESS) ==========\n");

                    return res.status(200).json({ 
                        success: true, 
                        message: 'Payment verified successfully.',
                        isPayment: true,
                        subscriptionExpiry: expiryDate
                    });
                }
            }
        }

        console.log("[PAYU-VERIFY] ERROR: PayU verification did not return success.");
        console.log("========== [PAYU-VERIFY] END (FAILED) ==========\n");
        return res.status(400).json({ success: false, message: 'Payment verification failed at Gateway.' });

    } catch (error) {
        console.error("[PAYU-VERIFY] CATCH ERROR:", error);
        res.status(500).json({ success: false, message: error.message });
    }
};

// ==========================================
// 3. WEBHOOK FUNCTION
// ==========================================

// @desc    Webhook for PayU (Server-to-Server communication)
// @route   POST /api/payment/webhook
// @access  Public (No Token, PayU will hit this directly)
exports.paymentWebhook = async (req, res , next) => {
    console.log("\n========== [PAYU-WEBHOOK] START ==========");
    try {
        const payuData = req.body;
        console.log("[PAYU-WEBHOOK] Webhook Payload Received:", JSON.stringify(payuData));

        const { txnid, amount, productinfo, firstname, email, status, hash } = payuData;
        const salt = process.env.PAYU_MERCHANT_SALT;
        const key = process.env.PAYU_MERCHANT_KEY;

        if (!hash || !status) {
            console.log("[PAYU-WEBHOOK] Invalid data received (Missing hash or status). Ignoring.");
            return res.status(200).send("No valid data received");
        }

        const reverseHashString = `${salt}|${status}|||||||||||${email}|${firstname}|${productinfo}|${amount}|${txnid}|${key}`;
        const calculatedHash = crypto.createHash('sha512').update(reverseHashString).digest('hex');

        if (hash === calculatedHash) {
            console.log(`[PAYU-WEBHOOK] Hash Matched! Status is: ${status}`);
            
            if (status === 'success') {
                const company = await Company.findOne({ email: email });

                if (company) {
                    const expiryDate = new Date();
                    expiryDate.setDate(expiryDate.getDate() + 30);

                    company.isPayment = true;
                    company.subscriptionExpiry = expiryDate;
                    company.lastTxnId = txnid;
                    await company.save();
                    
                    console.log(`[PAYU-WEBHOOK] SUCCESS: DB Updated. Subscription activated for ${email}`);
                } else {
                    console.log(`[PAYU-WEBHOOK] WARNING: User with email ${email} not found in DB.`);
                }
            }
        } else {
            console.log("[PAYU-WEBHOOK] ERROR: Hash mismatch. Possible spoofed request.");
        }

        console.log("========== [PAYU-WEBHOOK] END ==========\n");
        return res.status(200).send("OK");

    } catch (error) {
        console.error("[PAYU-WEBHOOK] CATCH ERROR:", error);
        return res.status(200).send("Error Handled"); 
    }
};