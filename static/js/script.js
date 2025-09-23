// Plant Disease Detection - Frontend JavaScript

document.addEventListener('DOMContentLoaded', function() {
    const uploadArea = document.getElementById('uploadArea');
    const fileInput = document.getElementById('fileInput');
    const fileInfo = document.getElementById('fileInfo');
    const previewImage = document.getElementById('previewImage');
    const fileName = document.getElementById('fileName');
    const fileSize = document.getElementById('fileSize');
    const analyzeBtn = document.getElementById('analyzeBtn');
    const cancelBtn = document.getElementById('cancelBtn');
    const loadingSection = document.getElementById('loadingSection');
    const resultsSection = document.getElementById('resultsSection');
    const errorSection = document.getElementById('errorSection');
    const errorMessage = document.getElementById('errorMessage');

    let selectedFile = null;

    // File input change handler
    fileInput.addEventListener('change', handleFileSelection);

    // Drag and drop handlers
    uploadArea.addEventListener('dragover', handleDragOver);
    uploadArea.addEventListener('dragleave', handleDragLeave);
    uploadArea.addEventListener('drop', handleDrop);
    uploadArea.addEventListener('click', () => fileInput.click());

    // Button handlers
    analyzeBtn.addEventListener('click', analyzeImage);
    cancelBtn.addEventListener('click', resetForm);

    function handleFileSelection(event) {
        const file = event.target.files[0];
        if (file) {
            processFile(file);
        }
    }

    function handleDragOver(event) {
        event.preventDefault();
        uploadArea.classList.add('dragover');
    }

    function handleDragLeave(event) {
        event.preventDefault();
        uploadArea.classList.remove('dragover');
    }

    function handleDrop(event) {
        event.preventDefault();
        uploadArea.classList.remove('dragover');
        
        const files = event.dataTransfer.files;
        if (files.length > 0) {
            const file = files[0];
            processFile(file);
        }
    }

    function processFile(file) {
        // Validate file type
        const allowedTypes = ['image/jpeg', 'image/jpg', 'image/png', 'image/gif', 'image/bmp'];
        if (!allowedTypes.includes(file.type)) {
            showError('Please upload a valid image file (JPG, PNG, GIF, or BMP).');
            return;
        }

        // Validate file size (16MB max)
        const maxSize = 16 * 1024 * 1024; // 16MB in bytes
        if (file.size > maxSize) {
            showError('File size too large. Please upload an image smaller than 16MB.');
            return;
        }

        selectedFile = file;

        // Display file info
        fileName.textContent = file.name;
        fileSize.textContent = formatFileSize(file.size);

        // Create and display preview
        const reader = new FileReader();
        reader.onload = function(e) {
            previewImage.src = e.target.result;
        };
        reader.readAsDataURL(file);

        // Show file info section and hide upload area
        uploadArea.style.display = 'none';
        fileInfo.style.display = 'flex';
        hideAllSections();
    }

    function analyzeImage() {
        if (!selectedFile) {
            showError('No file selected for analysis.');
            return;
        }

        // Show loading section
        hideAllSections();
        loadingSection.style.display = 'block';

        // Create FormData and upload file
        const formData = new FormData();
        formData.append('file', selectedFile);

        fetch('/upload', {
            method: 'POST',
            body: formData
        })
        .then(response => response.json())
        .then(data => {
            if (data.success) {
                displayResults(data);
            } else {
                showError(data.error || 'Analysis failed. Please try again.');
            }
        })
        .catch(error => {
            console.error('Error:', error);
            showError('Network error. Please check your connection and try again.');
        })
        .finally(() => {
            loadingSection.style.display = 'none';
        });
    }

    function displayResults(data) {
        // Store results in localStorage for result page
        localStorage.setItem('plantAnalysisResults', JSON.stringify(data));

        // Update result display elements
        document.getElementById('resultImage').src = data.image_url;
        document.getElementById('diseaseName').textContent = data.disease_info.name;
        document.getElementById('diseaseDescription').textContent = data.disease_info.description;
        document.getElementById('confidenceText').textContent = data.confidence + '%';

        // Set confidence bar
        const confidenceFill = document.getElementById('confidenceFill');
        confidenceFill.style.width = data.confidence + '%';
        
        // Set confidence bar color
        if (data.confidence >= 80) {
            confidenceFill.className = 'confidence-fill high';
        } else if (data.confidence >= 60) {
            confidenceFill.className = 'confidence-fill medium';
        } else {
            confidenceFill.className = 'confidence-fill low';
        }

        // Display prevention tips
        const preventionList = document.getElementById('preventionList');
        preventionList.innerHTML = '';
        if (data.disease_info.prevention) {
            data.disease_info.prevention.forEach(tip => {
                const li = document.createElement('li');
                li.textContent = tip;
                preventionList.appendChild(li);
            });
        }

        // Display treatment recommendations
        const treatmentList = document.getElementById('treatmentList');
        treatmentList.innerHTML = '';
        if (data.disease_info.treatment) {
            data.disease_info.treatment.forEach(treatment => {
                const li = document.createElement('li');
                li.textContent = treatment;
                treatmentList.appendChild(li);
            });
        }

        // Show results section
        hideAllSections();
        resultsSection.style.display = 'block';

        // Smooth scroll to results
        resultsSection.scrollIntoView({ behavior: 'smooth' });
    }

    function showError(message) {
        errorMessage.textContent = message;
        hideAllSections();
        errorSection.style.display = 'block';

        // Hide error after 5 seconds
        setTimeout(() => {
            errorSection.style.display = 'none';
        }, 5000);
    }

    function hideAllSections() {
        loadingSection.style.display = 'none';
        resultsSection.style.display = 'none';
        errorSection.style.display = 'none';
    }

    function formatFileSize(bytes) {
        if (bytes === 0) return '0 Bytes';
        const k = 1024;
        const sizes = ['Bytes', 'KB', 'MB', 'GB'];
        const i = Math.floor(Math.log(bytes) / Math.log(k));
        return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + ' ' + sizes[i];
    }

    // Global function for reset (can be called from HTML)
    window.resetForm = function() {
        selectedFile = null;
        fileInput.value = '';
        uploadArea.style.display = 'block';
        fileInfo.style.display = 'none';
        hideAllSections();
        previewImage.src = '';
        fileName.textContent = '';
        fileSize.textContent = '';

        // Clear localStorage
        localStorage.removeItem('plantAnalysisResults');

        // Scroll to top
        window.scrollTo({ top: 0, behavior: 'smooth' });
    };

    // Keyboard shortcuts
    document.addEventListener('keydown', function(event) {
        // Escape key to reset form
        if (event.key === 'Escape') {
            resetForm();
        }

        // Enter key to analyze when file is selected
        if (event.key === 'Enter' && selectedFile && analyzeBtn.style.display !== 'none') {
            analyzeImage();
        }
    });

    // Prevent default drag behaviors on document
    document.addEventListener('dragover', function(event) {
        event.preventDefault();
    });

    document.addEventListener('drop', function(event) {
        event.preventDefault();
    });
});

// Utility functions for image processing feedback
function showProcessingStep(step) {
    const steps = [
        'Uploading image...',
        'Preprocessing image...',
        'Analyzing plant features...',
        'Detecting disease patterns...',
        'Generating recommendations...'
    ];

    const loadingSection = document.getElementById('loadingSection');
    if (loadingSection) {
        const stepText = loadingSection.querySelector('p');
        if (stepText && steps[step]) {
            stepText.textContent = steps[step];
        }
    }
}

// Image validation utilities
function validateImageDimensions(file, callback) {
    const img = new Image();
    const url = URL.createObjectURL(file);
    
    img.onload = function() {
        const width = this.naturalWidth;
        const height = this.naturalHeight;
        
        // Minimum dimensions for good analysis
        if (width < 100 || height < 100) {
            callback(false, 'Image too small. Please upload an image at least 100x100 pixels.');
        } else if (width > 4000 || height > 4000) {
            callback(false, 'Image too large. Please upload an image smaller than 4000x4000 pixels.');
        } else {
            callback(true, 'Image dimensions are acceptable.');
        }
        
        URL.revokeObjectURL(url);
    };
    
    img.onerror = function() {
        callback(false, 'Invalid image file.');
        URL.revokeObjectURL(url);
    };
    
    img.src = url;
}

// Progressive enhancement for older browsers
if (!window.fetch) {
    // Fallback for browsers without fetch API
    window.fetch = function(url, options) {
        return new Promise(function(resolve, reject) {
            const xhr = new XMLHttpRequest();
            xhr.open(options.method || 'GET', url);
            
            xhr.onload = function() {
                resolve({
                    ok: xhr.status >= 200 && xhr.status < 300,
                    status: xhr.status,
                    json: function() {
                        return Promise.resolve(JSON.parse(xhr.responseText));
                    }
                });
            };
            
            xhr.onerror = function() {
                reject(new Error('Network error'));
            };
            
            xhr.send(options.body);
        });
    };
}