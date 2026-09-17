// Fallback if route is not found (404)
const notFound = (req, res, next) => {
    const error = new Error(`Route Not Found - ${req.originalUrl}`);
    res.status(404);
    next(error); // Ye error global handler ke paas chala jayega
};

// Global Error Handler
const errorHandler = (err, req, res, next) => {
    let statusCode = res.statusCode === 200 ? 500 : res.statusCode;
    let message = err.message;

    // 1. Mongoose Bad ObjectId Error (Agar galat ID pass ho)
    if (err.name === 'CastError' && err.kind === 'ObjectId') {
        statusCode = 404;
        message = 'Resource not found / Invalid ID';
    }

    // 2. Mongoose Duplicate Key Error (Jaise same email se 2 bar register karna)
    if (err.code === 11000) {
        statusCode = 400;
        message = 'Duplicate field value entered (Already exists)';
    }

    // 3. Mongoose Validation Error (Koi required field missing ho)
    if (err.name === 'ValidationError') {
        statusCode = 400;
        message = Object.values(err.errors).map(val => val.message).join(', ');
    }

    // 4. JWT Token Errors (Invalid ya expired token)
    if (err.name === 'JsonWebTokenError') {
        statusCode = 401;
        message = 'Invalid Token. Please login again!';
    }
    if (err.name === 'TokenExpiredError') {
        statusCode = 401;
        message = 'Token has expired. Please login again!';
    }

    // Response bhejein
    res.status(statusCode).json({
        success: false,
        message: message,
        // Error kahan aaya, uski detail. Production me isko hide karte hain security ke liye
        stack: process.env.NODE_ENV === 'production' ? null : err.stack,
    });
};

module.exports = { notFound, errorHandler };