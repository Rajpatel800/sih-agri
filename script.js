// Global variables
let selectedImage = null;
let base64Image = null;

// DOM elements
const uploadArea = document.getElementById('uploadArea');
const imageInput = document.getElementById('imageInput');
const imagePreview = document.getElementById('imagePreview');
const previewImg = document.getElementById('previewImg');
const analyzeBtn = document.getElementById('analyzeBtn');
const detectionForm = document.getElementById('detectionForm');
const loadingSection = document.getElementById('loadingSection');
const resultsSection = document.getElementById('resultsSection');
const errorSection = document.getElementById('errorSection');
const resultsContent = document.getElementById('resultsContent');
const errorMessage = document.getElementById('errorMessage');

// Initialize the application
document.addEventListener('DOMContentLoaded', function() {
    initializeEventListeners();
});

function initializeEventListeners() {
    // File input change
    imageInput.addEventListener('change', handleImageSelect);
    
    // Drag and drop events
    uploadArea.addEventListener('dragover', handleDragOver);
    uploadArea.addEventListener('dragleave', handleDragLeave);
    uploadArea.addEventListener('drop', handleDrop);
    
    // Form submission
    detectionForm.addEventListener('submit', handleFormSubmit);
    
    // Click to upload
    uploadArea.addEventListener('click', () => {
        imageInput.click();
    });
}

function handleDragOver(e) {
    e.preventDefault();
    uploadArea.classList.add('dragover');
}

function handleDragLeave(e) {
    e.preventDefault();
    uploadArea.classList.remove('dragover');
}

function handleDrop(e) {
    e.preventDefault();
    uploadArea.classList.remove('dragover');
    
    const files = e.dataTransfer.files;
    if (files.length > 0) {
        handleFile(files[0]);
    }
}

function handleImageSelect(e) {
    const file = e.target.files[0];
    if (file) {
        handleFile(file);
    }
}

function handleFile(file) {
    // Validate file type
    if (!file.type.startsWith('image/')) {
        showError('Please select a valid image file.');
        return;
    }
    
    // Validate file size (max 10MB)
    if (file.size > 10 * 1024 * 1024) {
        showError('Image size must be less than 10MB.');
        return;
    }
    
    selectedImage = file;
    
    // Convert to base64
    const reader = new FileReader();
    reader.onload = function(e) {
        base64Image = e.target.result;
        displayImagePreview();
        enableAnalyzeButton();
    };
    reader.readAsDataURL(file);
}

function displayImagePreview() {
    previewImg.src = base64Image;
    uploadArea.style.display = 'none';
    imagePreview.style.display = 'block';
}

function removeImage() {
    selectedImage = null;
    base64Image = null;
    imageInput.value = '';
    uploadArea.style.display = 'block';
    imagePreview.style.display = 'none';
    analyzeBtn.disabled = true;
    hideAllSections();
}

function enableAnalyzeButton() {
    analyzeBtn.disabled = false;
}

function hideAllSections() {
    loadingSection.style.display = 'none';
    resultsSection.style.display = 'none';
    errorSection.style.display = 'none';
}

function showError(message) {
    hideAllSections();
    errorMessage.textContent = message;
    errorSection.style.display = 'block';
}

function showLoading() {
    hideAllSections();
    loadingSection.style.display = 'block';
}

function showResults() {
    hideAllSections();
    resultsSection.style.display = 'block';
}

async function handleFormSubmit(e) {
    e.preventDefault();
    
    if (!selectedImage || !base64Image) {
        showError('Please select an image first.');
        return;
    }
    
    showLoading();
    
    try {
        const formData = {
            image: base64Image,
            plant_id: document.getElementById('plantId').value || null,
            latitude: document.getElementById('latitude').value ? parseFloat(document.getElementById('latitude').value) : null,
            longitude: document.getElementById('longitude').value ? parseFloat(document.getElementById('longitude').value) : null
        };
        
        // Remove null values
        Object.keys(formData).forEach(key => {
            if (formData[key] === null || formData[key] === '') {
                delete formData[key];
            }
        });
        
        const response = await fetch('/api/analyze-crop', {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
            },
            body: JSON.stringify(formData)
        });
        
        if (!response.ok) {
            const errorData = await response.json();
            throw new Error(errorData.message || 'Failed to analyze image');
        }
        
        const result = await response.json();
        console.log('API Response received:', result);
        displayResults(result);
        
    } catch (error) {
        console.error('Error analyzing image:', error);
        showError(`Failed to analyze image: ${error.message}`);
    }
}

function displayResults(data) {
    resultsContent.innerHTML = '';
    console.log('Processing results data:', data);
    
    // Handle different possible response structures from Kindwise API
    let results = [];
    
    if (data.results && Array.isArray(data.results)) {
        results = data.results;
    } else if (data.diseases && Array.isArray(data.diseases)) {
        results = data.diseases;
    } else if (data.predictions && Array.isArray(data.predictions)) {
        results = data.predictions;
    } else if (Array.isArray(data)) {
        results = data;
    } else if (data.result && Array.isArray(data.result)) {
        results = data.result;
    } else if (data.result && data.result.disease && data.result.disease.suggestions) {
        // Handle Kindwise API response structure
        const cropInfo = data.result.crop && data.result.crop.suggestions && data.result.crop.suggestions.length > 0 
            ? data.result.crop.suggestions[0] 
            : { name: 'Unknown Plant', scientific_name: 'Unknown' };
            
        results = data.result.disease.suggestions.map(disease => ({
            disease_name: disease.name,
            probability: disease.probability,
            scientific_name: disease.scientific_name,
            plant_name: cropInfo.name,
            plant_scientific_name: cropInfo.scientific_name,
            plant_health_status: 'diseased',
            suggestions: [
                `Disease: ${disease.name} (${disease.scientific_name})`,
                `Plant: ${cropInfo.name} (${cropInfo.scientific_name})`,
                `Confidence: ${Math.round(disease.probability * 100)}%`
            ]
        }));
    }
    
    if (results.length === 0) {
        resultsContent.innerHTML = '<p>No diseases or issues detected in the image.</p>';
        showResults();
        return;
    }
    
    results.forEach((result, index) => {
        const resultCard = createResultCard(result, index);
        resultsContent.appendChild(resultCard);
    });
    
    showResults();
}

function createResultCard(result, index) {
    const card = document.createElement('div');
    card.className = 'result-card';
    
    const probability = Math.round(result.probability * 100);
    const healthStatusClass = result.plant_health_status === 'diseased' ? 'diseased' : 'healthy';
    
    card.innerHTML = `
        <div class="result-header">
            <div class="disease-name">${result.disease_name || 'Unknown Disease'}</div>
            <div class="probability">${probability}% Confidence</div>
        </div>
        
        <div class="plant-info">
            <div class="plant-name">${result.plant_name || 'Unknown Plant'}</div>
            <span class="health-status ${healthStatusClass}">
                ${result.plant_health_status || 'Unknown Status'}
            </span>
        </div>
        
        ${result.suggestions && result.suggestions.length > 0 ? `
            <div class="suggestions">
                <h4><i class="fas fa-lightbulb"></i> Recommendations:</h4>
                <ul>
                    ${result.suggestions.map(suggestion => `<li>${suggestion}</li>`).join('')}
                </ul>
            </div>
        ` : ''}
    `;
    
    return card;
}

function resetForm() {
    removeImage();
    document.getElementById('plantId').value = '';
    document.getElementById('latitude').value = '';
    document.getElementById('longitude').value = '';
    hideAllSections();
}

// Utility function to convert file to base64
function fileToBase64(file) {
    return new Promise((resolve, reject) => {
        const reader = new FileReader();
        reader.readAsDataURL(file);
        reader.onload = () => resolve(reader.result);
        reader.onerror = error => reject(error);
    });
}

// Add some utility functions for better UX
function validateImageFile(file) {
    const validTypes = ['image/jpeg', 'image/jpg', 'image/png', 'image/gif', 'image/webp'];
    return validTypes.includes(file.type);
}

function formatFileSize(bytes) {
    if (bytes === 0) return '0 Bytes';
    const k = 1024;
    const sizes = ['Bytes', 'KB', 'MB', 'GB'];
    const i = Math.floor(Math.log(bytes) / Math.log(k));
    return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + ' ' + sizes[i];
}

// Add keyboard shortcuts
document.addEventListener('keydown', function(e) {
    // Escape key to reset form
    if (e.key === 'Escape') {
        resetForm();
    }
    
    // Enter key to submit form (when not in input fields)
    if (e.key === 'Enter' && !['INPUT', 'TEXTAREA'].includes(e.target.tagName)) {
        if (!analyzeBtn.disabled) {
            detectionForm.dispatchEvent(new Event('submit'));
        }
    }
});

// Add image compression for better API performance
function compressImage(file, maxWidth = 1024, quality = 0.8) {
    return new Promise((resolve) => {
        const canvas = document.createElement('canvas');
        const ctx = canvas.getContext('2d');
        const img = new Image();
        
        img.onload = function() {
            // Calculate new dimensions
            let { width, height } = img;
            if (width > maxWidth) {
                height = (height * maxWidth) / width;
                width = maxWidth;
            }
            
            canvas.width = width;
            canvas.height = height;
            
            // Draw and compress
            ctx.drawImage(img, 0, 0, width, height);
            canvas.toBlob(resolve, 'image/jpeg', quality);
        };
        
        img.src = URL.createObjectURL(file);
    });
}
