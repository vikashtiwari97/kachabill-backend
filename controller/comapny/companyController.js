const Company = require('../../models/company/Company');
const jwt = require('jsonwebtoken');

const generateToken = (id) => {
    return jwt.sign({ id }, process.env.JWT_ACCESS_SECRET, { expiresIn: '30d' });
};

// @desc    Register a new company
// @route   POST /api/companies/register
exports.registerCompany = async (req, res) => {
    try {
        // Form-data fields ko destructure kar rahe hain
        const { 
            companyName, ownerName, email, password, phone, alternatePhone, 
            gstNumber, panNumber, businessType, isPayment,
            addressLine1, addressLine2, city, state, pincode, country 
        } = req.body;

        // Validation for required fields
        if (!companyName || !email || !password || !phone || !addressLine1 || !city || !state || !pincode) {
            return res.status(400).json({ success: false, message: 'Please provide all required fields' });
        }

        // Check if company already exists
        const companyExists = await Company.findOne({ email });
        if (companyExists) {
            return res.status(400).json({ success: false, message: 'Company with this email already exists' });
        }

        // Logo handle karna
        let logoFilename = 'default-logo.png';
        if (req.file) {
            logoFilename = req.file.filename;
        }

        // Database me save karne ke liye Address Object bana rahe hain
        const addressObj = {
            line1: addressLine1,
            line2: addressLine2 || '',
            city: city,
            state: state,
            pincode: pincode,
            country: country || 'India'
        };

        // Create company
        const company = await Company.create({
            companyName,
            ownerName,
            email,
            password,
            phone,
            alternatePhone,
            gstNumber,
            panNumber,
            businessType,
            address: addressObj, // Yahan nested object pass kiya
            isPayment: isPayment === 'true' || isPayment === true, 
            logo: logoFilename
        });

        res.status(201).json({
            success: true,
            message: 'Company registered successfully!',
            data: {
                _id: company._id,
                companyName: company.companyName,
                email: company.email,
                logo: company.logo,
                token: generateToken(company._id)
            }
        });
    } catch (error) {
        res.status(500).json({ success: false, message: error.message });
    }
};

// @desc    Update company profile
// @route   PUT /api/companies/profile
exports.updateCompanyProfile = async (req, res) => {
    try {
        let updateData = { ...req.body };
        
        // Agar logo update hua hai
        if (req.file) {
            updateData.logo = req.file.filename;
        }

        // Agar user address update kar raha hai
        if (req.body.addressLine1 || req.body.city || req.body.state || req.body.pincode) {
            updateData.address = {
                line1: req.body.addressLine1,
                line2: req.body.addressLine2 || '',
                city: req.body.city,
                state: req.body.state,
                pincode: req.body.pincode,
                country: req.body.country || 'India'
            };
        }

        // Password directly is route se update nahi hona chahiye
        delete updateData.password;
        delete updateData.email; // Usually email update allow nahi karte easily, ya alag route banate hain

        const company = await Company.findByIdAndUpdate(req.user.id, updateData, {
            new: true,
            runValidators: true
        });

        res.status(200).json({ success: true, data: company });
    } catch (error) {
        res.status(500).json({ success: false, message: error.message });
    }
};

// @desc    Login company
// @route   POST /api/companies/login
exports.loginCompany = async (req, res) => {
    try {
        const { email, password } = req.body;

        // Validation
        if (!email || !password) {
            return res.status(400).json({ success: false, message: 'Please provide email and password' });
        }

        // Check for company - schema me password select: false hai, isliye explicitly select('+password') karna padega
        const company = await Company.findOne({ email }).select('+password');

        if (!company) {
            return res.status(401).json({ success: false, message: 'Invalid credentials' });
        }

        // Match password using the method defined in Schema
        const isMatch = await company.matchPassword(password);
        if (!isMatch) {
            return res.status(401).json({ success: false, message: 'Invalid credentials' });
        }

        // Login successful
        res.status(200).json({
            success: true,
            message: 'Login successful',
            data: {
                _id: company._id,
                companyName: company.companyName,
                email: company.email,
                logo: company.logo,
                isPayment: company.isPayment,
                token: generateToken(company._id) // Token bhej rahe hain app me save karne ke liye
            }
        });
    } catch (error) {
        res.status(500).json({ success: false, message: error.message });
    }
};

// @desc    Get logged in company profile (Get by ID using Token)
// @route   GET /api/companies/profile
exports.getCompanyProfile = async (req, res) => {
    try {
        // req.user.id aapke "protect" middleware se aayega
        const company = await Company.findById(req.user.id);
        
        if (!company) {
            return res.status(404).json({ success: false, message: 'Company not found' });
        }

        res.status(200).json({ success: true, data: company });
    } catch (error) {
        res.status(500).json({ success: false, message: error.message });
    }
};

// @desc    Delete company account
// @route   DELETE /api/companies/profile
exports.deleteCompany = async (req, res) => {
    try {
        const company = await Company.findById(req.user.id);

        if (!company) {
            return res.status(404).json({ success: false, message: 'Company not found' });
        }

        await Company.findByIdAndDelete(req.user.id);

        // Note: Agar aap chahe to GridFS se inka logo aur inke saare bills bhi yahan delete karwa sakte hain future me.

        res.status(200).json({ success: true, message: 'Company account deleted successfully' });
    } catch (error) {
        res.status(500).json({ success: false, message: error.message });
    }
};