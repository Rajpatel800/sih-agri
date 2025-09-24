from flask import Flask, request, jsonify, send_from_directory
from flask_cors import CORS
import requests
import os
from dotenv import load_dotenv
import base64
import json

# Load environment variables
load_dotenv()

app = Flask(__name__)
CORS(app)

# Kindwise API configuration
KINDWISE_API_BASE = os.getenv('KINDWISE_API_BASE_URL', 'https://crop.kindwise.com/api/v1')
KINDWISE_API_KEY = os.getenv('KINDWISE_API_KEY', 'F2ffXDannBDAtNMEI4iDYluLT1lVLQF5D3B8VzftGlOUgDkW3u')

@app.route('/')
def index():
    return send_from_directory('.', 'index.html')

@app.route('/<path:filename>')
def static_files(filename):
    return send_from_directory('.', filename)

@app.route('/health', methods=['GET'])
def health_check():
    return jsonify({
        'status': 'OK',
        'message': 'Crop Disease Detection API is running'
    })

@app.route('/api/analyze-crop', methods=['POST'])
def analyze_crop():
    try:
        data = request.get_json()
        
        # Validate required fields
        if not data or 'image' not in data:
            return jsonify({
                'error': 'Image is required',
                'message': 'Please provide an image for analysis'
            }), 400
        
        # Prepare request data for Kindwise API
        request_data = {
            'image': data['image']
        }
        
        # Add optional fields if provided
        if 'plant_id' in data and data['plant_id']:
            request_data['plant_id'] = data['plant_id']
        if 'latitude' in data and data['latitude']:
            request_data['latitude'] = data['latitude']
        if 'longitude' in data and data['longitude']:
            request_data['longitude'] = data['longitude']
        
        print('Sending request to Kindwise API...')
        
        # Make request to Kindwise API
        headers = {
            'Api-Key': KINDWISE_API_KEY,
            'Content-Type': 'application/json'
        }
        
        response = requests.post(
            f'{KINDWISE_API_BASE}/identification',
            json={'images': [request_data['image']]},
            headers=headers,
            timeout=30
        )
        
        print(f'Kindwise API response received: {response.status_code}')
        
        # Return the response from Kindwise API
        return jsonify(response.json()), response.status_code
        
    except requests.exceptions.Timeout:
        return jsonify({
            'error': 'Request Timeout',
            'message': 'The analysis is taking too long. Please try again with a smaller image.'
        }), 408
        
    except requests.exceptions.ConnectionError:
        return jsonify({
            'error': 'Service Unavailable',
            'message': 'Unable to connect to the analysis service. Please try again later.'
        }), 503
        
    except requests.exceptions.RequestException as e:
        print(f'Error calling Kindwise API: {str(e)}')
        return jsonify({
            'error': 'API Error',
            'message': 'Failed to communicate with the analysis service.'
        }), 500
        
    except Exception as e:
        print(f'Unexpected error: {str(e)}')
        return jsonify({
            'error': 'Internal Server Error',
            'message': 'An unexpected error occurred. Please try again.'
        }), 500

@app.route('/api/identification/<identification_id>', methods=['GET'])
def get_identification(identification_id):
    try:
        headers = {
            'Authorization': f'Bearer {KINDWISE_API_KEY}'
        }
        
        response = requests.get(
            f'{KINDWISE_API_BASE}/identification/{identification_id}',
            headers=headers
        )
        
        return jsonify(response.json()), response.status_code
        
    except Exception as e:
        print(f'Error fetching identification: {str(e)}')
        return jsonify({
            'error': 'Failed to fetch identification',
            'message': 'Unknown error occurred'
        }), 500

@app.route('/api/identifications', methods=['GET'])
def get_identifications():
    try:
        page = request.args.get('page', 1)
        limit = request.args.get('limit', 10)
        status = request.args.get('status')
        plant_id = request.args.get('plant_id')
        
        params = {
            'page': page,
            'limit': limit
        }
        
        if status:
            params['status'] = status
        if plant_id:
            params['plant_id'] = plant_id
        
        headers = {
            'Authorization': f'Bearer {KINDWISE_API_KEY}'
        }
        
        response = requests.get(
            f'{KINDWISE_API_BASE}/identification',
            params=params,
            headers=headers
        )
        
        return jsonify(response.json()), response.status_code
        
    except Exception as e:
        print(f'Error fetching identifications: {str(e)}')
        return jsonify({
            'error': 'Failed to fetch identifications',
            'message': 'Unknown error occurred'
        }), 500

@app.route('/api/plants', methods=['GET'])
def get_plants():
    try:
        page = request.args.get('page', 1)
        limit = request.args.get('limit', 50)
        name = request.args.get('name')
        
        params = {
            'page': page,
            'limit': limit
        }
        
        if name:
            params['name'] = name
        
        headers = {
            'Authorization': f'Bearer {KINDWISE_API_KEY}'
        }
        
        response = requests.get(
            f'{KINDWISE_API_BASE}/plants',
            params=params,
            headers=headers
        )
        
        return jsonify(response.json()), response.status_code
        
    except Exception as e:
        print(f'Error fetching plants: {str(e)}')
        return jsonify({
            'error': 'Failed to fetch plants',
            'message': 'Unknown error occurred'
        }), 500

@app.route('/api/diseases', methods=['GET'])
def get_diseases():
    try:
        page = request.args.get('page', 1)
        limit = request.args.get('limit', 50)
        
        params = {
            'page': page,
            'limit': limit
        }
        
        headers = {
            'Authorization': f'Bearer {KINDWISE_API_KEY}'
        }
        
        response = requests.get(
            f'{KINDWISE_API_BASE}/diseases',
            params=params,
            headers=headers
        )
        
        return jsonify(response.json()), response.status_code
        
    except Exception as e:
        print(f'Error fetching diseases: {str(e)}')
        return jsonify({
            'error': 'Failed to fetch diseases',
            'message': 'Unknown error occurred'
        }), 500

@app.route('/api/feedback', methods=['POST'])
def submit_feedback():
    try:
        data = request.get_json()
        
        if not data or not all(key in data for key in ['identification_id', 'feedback_type', 'message']):
            return jsonify({
                'error': 'Missing required fields',
                'message': 'identification_id, feedback_type, and message are required'
            }), 400
        
        headers = {
            'Authorization': f'Bearer {KINDWISE_API_KEY}',
            'Content-Type': 'application/json'
        }
        
        response = requests.post(
            f'{KINDWISE_API_BASE}/feedback',
            json=data,
            headers=headers
        )
        
        return jsonify(response.json()), response.status_code
        
    except Exception as e:
        print(f'Error submitting feedback: {str(e)}')
        return jsonify({
            'error': 'Failed to submit feedback',
            'message': 'Unknown error occurred'
        }), 500

if __name__ == '__main__':
    port = int(os.getenv('PORT', 5000))
    debug = os.getenv('NODE_ENV', 'development') == 'development'
    
    print(f'🚀 Crop Disease Detection Server starting on port {port}')
    print(f'📱 Open http://localhost:{port} in your browser')
    print(f'🔑 Make sure to set your KINDWISE_API_KEY in the .env file')
    
    app.run(host='0.0.0.0', port=port, debug=debug)
