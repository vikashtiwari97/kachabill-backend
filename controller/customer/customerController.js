const Customer = require('../../models/customer/Customer');

// @desc    Add a new customer for logged-in company
// @route   POST /api/customers/add
// @access  Protected (Token Required)
exports.addCustomer = async (req, res) => {
    try {
        // Yahan customerCompanyName add kiya
        const { 
            customerName, customerCompanyName, phone, email, gstin, panNumber, 
            addressLine1, addressLine2, city, state, pincode, country,
            openingBalance, balanceType 
        } = req.body;

        // Validation (customerCompanyName isme nahi hai kyunki wo required nahi hai)
        if (!customerName || !phone || !addressLine1 || !city || !state || !pincode) {
            return res.status(400).json({ success: false, message: 'Please provide all required fields' });
        }

        // Determine customer type based on GSTIN
        let customerType = 'B2C';
        if (gstin && gstin.trim() !== '') {
            customerType = 'B2B';
        }

        // Create customer linked with logged-in company ID
        const customer = await Customer.create({
            company: req.user.id, 
            customerName,
            customerCompanyName: customerCompanyName || '', // Yahan map kiya
            phone,
            email: email || '',
            gstin: gstin || null,
            panNumber: panNumber || null,
            customerType,
            address: {
                line1: addressLine1,
                line2: addressLine2 || '',
                city,
                state,
                pincode,
                country: country || 'India'
            },
            openingBalance: openingBalance || 0,
            balanceType: balanceType || 'Zero'
        });

        res.status(201).json({
            success: true,
            message: 'Customer added successfully',
            data: customer
        });
    } catch (error) {
        res.status(500).json({ success: false, message: error.message });
    }
};

// @desc    Get all customers belonging to the logged-in company
// @route   GET /api/customers/get-all
// @access  Protected
exports.getCompanyCustomers = async (req, res) => {
    try {
        // Sirf wahi customers nikalega jo is company ke hain
        const customers = await Customer.find({ company: req.user.id }).sort({ createdAt: -1 });

        res.status(200).json({
            success: true,
            count: customers.length,
            data: customers
        });
    } catch (error) {
        res.status(500).json({ success: false, message: error.message });
    }
};

// @desc    Get single customer by ID
// @route   GET /api/customers/:id
// @access  Protected
exports.getCustomerById = async (req, res) => {
    try {
        const customer = await Customer.findOne({ _id: req.params.id, company: req.user.id });

        if (!customer) {
            return res.status(404).json({ success: false, message: 'Customer not found' });
        }

        res.status(200).json({ success: true, data: customer });
    } catch (error) {
        res.status(500).json({ success: false, message: error.message });
    }
};

// @desc    Update customer details
// @route   PUT /api/customers/update/:id
// @access  Protected
exports.updateCustomer = async (req, res) => {
    try {
        let updateData = { ...req.body };

        // Agar address update ho raha hai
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

        // Auto update type if gstin changes
        if (updateData.gstin !== undefined) {
            updateData.customerType = (updateData.gstin && updateData.gstin.trim() !== '') ? 'B2B' : 'B2C';
        }

        // Ensure company ID cannot be tampered with
        delete updateData.company;

        const customer = await Customer.findOneAndUpdate(
            { _id: req.params.id, company: req.user.id }, 
            updateData, 
            { new: true, runValidators: true }
        );

        if (!customer) {
            return res.status(404).json({ success: false, message: 'Customer not found or unauthorized' });
        }

        res.status(200).json({
            success: true,
            message: 'Customer updated successfully',
            data: customer
        });
    } catch (error) {
        res.status(500).json({ success: false, message: error.message });
    }
};

// @desc    Delete a customer
// @route   DELETE /api/customers/delete/:id
// @access  Protected
exports.deleteCustomer = async (notes, res) => {
    try {
        const customer = await Customer.findOneAndDelete({ _id: notes.params.id, company: notes.user.id });

        if (!customer) {
            return res.status(404).json({ success: false, message: 'Customer not found' });
        }

        notes.status(200).json({ success: true, message: 'Customer deleted successfully' });
    } catch (error) {
        res.status(500).json({ success: false, message: error.message });
    }
};