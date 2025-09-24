const express = require('express');
const cors = require('cors');
const axios = require('axios');
const path = require('path');
require('dotenv').config();

const app = express();
const PORT = process.env.PORT || 3000;

// Middleware
app.use(cors());
app.use(express.json({ limit: '50mb' }));
app.use(express.urlencoded({ extended: true, limit: '50mb' }));

// Serve static files
app.use(express.static(path.join(__dirname)));

// Kindwise API configuration
const KINDWISE_API_BASE = 'https://crop.kindwise.com/api/v1';
const KINDWISE_API_KEY = process.env.KINDWISE_API_KEY || 'F2ffXDannBDAtNMEI4iDYluLT1lVLQF5D3B8VzftGlOUgDkW3u';

// Health check endpoint
app.get('/health', (req, res) => {
    res.json({ status: 'OK', message: 'Crop Disease Detection API is running' });
});

// Main crop analysis endpoint
app.post('/api/analyze-crop', async (req, res) => {
    try {
        const { image, plant_id, latitude, longitude } = req.body;
        
        // Validate required fields
        if (!image) {
            return res.status(400).json({ 
                error: 'Image is required',
                message: 'Please provide an image for analysis'
            });
        }
        
        // Prepare request data for Kindwise API
        const requestData = {
            image: image,
            ...(plant_id && { plant_id }),
            ...(latitude && { latitude }),
            ...(longitude && { longitude })
        };
        
        console.log('Sending request to Kindwise API...');
        
        // Make request to Kindwise API
        const kindwiseResponse = await axios.post(
            `${KINDWISE_API_BASE}/identification`,
            {
                images: [requestData.image]
            },
            {
                headers: {
                    'Api-Key': KINDWISE_API_KEY,
                    'Content-Type': 'application/json'
                },
                timeout: 30000 // 30 second timeout
            }
        );
        
        console.log('Kindwise API response received:', kindwiseResponse.status);
        console.log('Kindwise API response data:', JSON.stringify(kindwiseResponse.data, null, 2));
        
        // Return the response from Kindwise API
        res.json(kindwiseResponse.data);
        
    } catch (error) {
        console.error('Error calling Kindwise API:', error.message);
        
        // Handle different types of errors
        if (error.response) {
            // Kindwise API returned an error
            const status = error.response.status;
            const message = error.response.data?.message || error.response.data?.error || 'API request failed';
            
            res.status(status).json({
                error: 'Kindwise API Error',
                message: message,
                status: status
            });
        } else if (error.code === 'ECONNABORTED') {
            // Timeout error
            res.status(408).json({
                error: 'Request Timeout',
                message: 'The analysis is taking too long. Please try again with a smaller image.'
            });
        } else if (error.code === 'ENOTFOUND' || error.code === 'ECONNREFUSED') {
            // Network error
            res.status(503).json({
                error: 'Service Unavailable',
                message: 'Unable to connect to the analysis service. Please try again later.'
            });
        } else {
            // Other errors
            res.status(500).json({
                error: 'Internal Server Error',
                message: 'An unexpected error occurred. Please try again.'
            });
        }
    }
});

// Get identification by ID
app.get('/api/identification/:id', async (req, res) => {
    try {
        const { id } = req.params;
        
        const response = await axios.get(
            `${KINDWISE_API_BASE}/identification/${id}`,
            {
                headers: {
                    'Authorization': `Bearer ${KINDWISE_API_KEY}`
                }
            }
        );
        
        res.json(response.data);
    } catch (error) {
        console.error('Error fetching identification:', error.message);
        res.status(error.response?.status || 500).json({
            error: 'Failed to fetch identification',
            message: error.response?.data?.message || 'Unknown error occurred'
        });
    }
});

// Get all identifications
app.get('/api/identifications', async (req, res) => {
    try {
        const { page = 1, limit = 10, status, plant_id } = req.query;
        
        const params = new URLSearchParams({
            page: page.toString(),
            limit: limit.toString(),
            ...(status && { status }),
            ...(plant_id && { plant_id })
        });
        
        const response = await axios.get(
            `${KINDWISE_API_BASE}/identification?${params}`,
            {
                headers: {
                    'Authorization': `Bearer ${KINDWISE_API_KEY}`
                }
            }
        );
        
        res.json(response.data);
    } catch (error) {
        console.error('Error fetching identifications:', error.message);
        res.status(error.response?.status || 500).json({
            error: 'Failed to fetch identifications',
            message: error.response?.data?.message || 'Unknown error occurred'
        });
    }
});

// Get plants list
app.get('/api/plants', async (req, res) => {
    try {
        const { page = 1, limit = 50, name } = req.query;
        
        const params = new URLSearchParams({
            page: page.toString(),
            limit: limit.toString(),
            ...(name && { name })
        });
        
        const response = await axios.get(
            `${KINDWISE_API_BASE}/plants?${params}`,
            {
                headers: {
                    'Authorization': `Bearer ${KINDWISE_API_KEY}`
                }
            }
        );
        
        res.json(response.data);
    } catch (error) {
        console.error('Error fetching plants:', error.message);
        res.status(error.response?.status || 500).json({
            error: 'Failed to fetch plants',
            message: error.response?.data?.message || 'Unknown error occurred'
        });
    }
});

// Get diseases list
app.get('/api/diseases', async (req, res) => {
    try {
        const { page = 1, limit = 50 } = req.query;
        
        const params = new URLSearchParams({
            page: page.toString(),
            limit: limit.toString()
        });
        
        const response = await axios.get(
            `${KINDWISE_API_BASE}/diseases?${params}`,
            {
                headers: {
                    'Authorization': `Bearer ${KINDWISE_API_KEY}`
                }
            }
        );
        
        res.json(response.data);
    } catch (error) {
        console.error('Error fetching diseases:', error.message);
        res.status(error.response?.status || 500).json({
            error: 'Failed to fetch diseases',
            message: error.response?.data?.message || 'Unknown error occurred'
        });
    }
});

// Submit feedback
app.post('/api/feedback', async (req, res) => {
    try {
        const { identification_id, feedback_type, message } = req.body;
        
        if (!identification_id || !feedback_type || !message) {
            return res.status(400).json({
                error: 'Missing required fields',
                message: 'identification_id, feedback_type, and message are required'
            });
        }
        
        const response = await axios.post(
            `${KINDWISE_API_BASE}/feedback`,
            { identification_id, feedback_type, message },
            {
                headers: {
                    'Authorization': `Bearer ${KINDWISE_API_KEY}`,
                    'Content-Type': 'application/json'
                }
            }
        );
        
        res.json(response.data);
    } catch (error) {
        console.error('Error submitting feedback:', error.message);
        res.status(error.response?.status || 500).json({
            error: 'Failed to submit feedback',
            message: error.response?.data?.message || 'Unknown error occurred'
        });
    }
});

// Error handling middleware
app.use((err, req, res, next) => {
    console.error('Unhandled error:', err);
    res.status(500).json({
        error: 'Internal Server Error',
        message: 'An unexpected error occurred'
    });
});

// 404 handler
app.use((req, res) => {
    res.status(404).json({
        error: 'Not Found',
        message: 'The requested endpoint does not exist'
    });
});

// Start server
app.listen(PORT, () => {
    console.log(`🚀 Crop Disease Detection Server running on port ${PORT}`);
    console.log(`📱 Open http://localhost:${PORT} in your browser`);
    console.log(`🔑 Make sure to set your KINDWISE_API_KEY in the .env file`);
});

module.exports = app;
