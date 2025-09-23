import os
import cv2
import numpy as np
from PIL import Image
from flask import Flask, render_template, request, jsonify, url_for, send_from_directory
from werkzeug.utils import secure_filename
import pickle
from datetime import datetime

app = Flask(__name__)
app.config['SECRET_KEY'] = os.environ.get('SESSION_SECRET', 'plant-disease-detection-secret')
app.config['UPLOAD_FOLDER'] = 'uploads'
app.config['MAX_CONTENT_LENGTH'] = 16 * 1024 * 1024  # 16MB max file size

# Allowed extensions for image upload
ALLOWED_EXTENSIONS = {'png', 'jpg', 'jpeg', 'gif', 'bmp'}

# Plant disease information database
DISEASE_DATABASE = {
    'healthy': {
        'name': 'Healthy Plant',
        'description': 'Your plant appears to be healthy with no visible signs of disease.',
        'prevention': [
            'Maintain proper watering schedule',
            'Ensure adequate sunlight exposure',
            'Provide proper fertilization',
            'Regular inspection for early disease detection'
        ],
        'treatment': ['Continue current care routine', 'Monitor plant regularly']
    },
    'leaf_spot': {
        'name': 'Leaf Spot Disease',
        'description': 'Fungal or bacterial infection causing dark spots on leaves.',
        'prevention': [
            'Avoid watering leaves directly',
            'Ensure good air circulation',
            'Remove infected leaves immediately',
            'Apply preventive fungicide spray'
        ],
        'treatment': [
            'Remove all infected leaves',
            'Apply copper-based fungicide',
            'Improve air circulation',
            'Reduce humidity around plant'
        ]
    },
    'blight': {
        'name': 'Plant Blight',
        'description': 'Serious fungal disease causing rapid leaf death and plant decline.',
        'prevention': [
            'Plant disease-resistant varieties',
            'Ensure proper spacing between plants',
            'Avoid overhead watering',
            'Crop rotation practices'
        ],
        'treatment': [
            'Remove and destroy infected plant parts',
            'Apply systemic fungicide',
            'Improve drainage',
            'Consider removing severely infected plants'
        ]
    },
    'rust': {
        'name': 'Plant Rust',
        'description': 'Fungal disease characterized by orange or rust-colored spots.',
        'prevention': [
            'Choose rust-resistant plant varieties',
            'Provide adequate spacing for air flow',
            'Water at soil level, not on leaves',
            'Remove plant debris regularly'
        ],
        'treatment': [
            'Apply fungicide containing tebuconazole',
            'Remove infected leaves',
            'Increase air circulation',
            'Monitor and treat surrounding plants'
        ]
    }
}

def allowed_file(filename):
    """Check if uploaded file has allowed extension"""
    return '.' in filename and filename.rsplit('.', 1)[1].lower() in ALLOWED_EXTENSIONS

def preprocess_image(image_path):
    """Preprocess uploaded image for disease detection"""
    try:
        # Load image using OpenCV
        img = cv2.imread(image_path)
        if img is None:
            return None
        
        # Convert BGR to RGB
        img_rgb = cv2.cvtColor(img, cv2.COLOR_BGR2RGB)
        
        # Resize image to standard size
        img_resized = cv2.resize(img_rgb, (224, 224))
        
        # Normalize pixel values
        img_normalized = img_resized.astype(np.float32) / 255.0
        
        return img_normalized
    except Exception as e:
        print(f"Error preprocessing image: {e}")
        return None

def detect_plant_disease(image_path):
    """
    Basic plant disease detection using image processing techniques
    This is a simplified implementation - in production, you would use a trained ML model
    """
    try:
        # Preprocess the image
        processed_img = preprocess_image(image_path)
        if processed_img is None:
            return 'healthy', 0.5
        
        # Load original image for analysis
        img = cv2.imread(image_path)
        img_hsv = cv2.cvtColor(img, cv2.COLOR_BGR2HSV)
        
        # Analyze image characteristics for disease detection
        # This is a basic rule-based approach
        
        # Calculate color statistics
        mean_hue = np.mean(img_hsv[:, :, 0])
        mean_saturation = np.mean(img_hsv[:, :, 1])
        mean_value = np.mean(img_hsv[:, :, 2])
        
        # Detect dark spots (potential leaf spot disease)
        gray = cv2.cvtColor(img, cv2.COLOR_BGR2GRAY)
        dark_spots = cv2.threshold(gray, 60, 255, cv2.THRESH_BINARY_INV)[1]
        dark_spot_ratio = np.sum(dark_spots == 255) / (dark_spots.shape[0] * dark_spots.shape[1])
        
        # Detect brown/rust colored areas
        lower_brown = np.array([8, 50, 50])
        upper_brown = np.array([25, 255, 255])
        brown_mask = cv2.inRange(img_hsv, lower_brown, upper_brown)
        brown_ratio = np.sum(brown_mask == 255) / (brown_mask.shape[0] * brown_mask.shape[1])
        
        # Detect yellowing (potential blight)
        lower_yellow = np.array([20, 100, 100])
        upper_yellow = np.array([30, 255, 255])
        yellow_mask = cv2.inRange(img_hsv, lower_yellow, upper_yellow)
        yellow_ratio = np.sum(yellow_mask == 255) / (yellow_mask.shape[0] * yellow_mask.shape[1])
        
        # Simple rule-based classification
        confidence = 0.6
        
        if dark_spot_ratio > 0.15:
            return 'leaf_spot', min(0.85, 0.5 + dark_spot_ratio * 2)
        elif brown_ratio > 0.12:
            return 'rust', min(0.8, 0.5 + brown_ratio * 2.5)
        elif yellow_ratio > 0.2 or mean_value < 80:
            return 'blight', min(0.75, 0.5 + yellow_ratio * 1.5)
        else:
            # Check for healthy green vegetation
            lower_green = np.array([35, 40, 40])
            upper_green = np.array([85, 255, 255])
            green_mask = cv2.inRange(img_hsv, lower_green, upper_green)
            green_ratio = np.sum(green_mask == 255) / (green_mask.shape[0] * green_mask.shape[1])
            
            if green_ratio > 0.3:
                return 'healthy', min(0.9, 0.6 + green_ratio)
            else:
                return 'healthy', 0.6
        
    except Exception as e:
        print(f"Error in disease detection: {e}")
        return 'healthy', 0.5

@app.route('/')
def index():
    """Main page with image upload interface"""
    return render_template('index.html')

@app.route('/upload', methods=['POST'])
def upload_file():
    """Handle image upload and disease detection"""
    try:
        if 'file' not in request.files:
            return jsonify({'error': 'No file selected'}), 400
        
        file = request.files['file']
        if file.filename == '':
            return jsonify({'error': 'No file selected'}), 400
        
        if file and file.filename and allowed_file(file.filename):
            # Secure the filename and save
            filename = secure_filename(file.filename)
            timestamp = datetime.now().strftime('%Y%m%d_%H%M%S_')
            filename = timestamp + filename
            filepath = os.path.join(app.config['UPLOAD_FOLDER'], filename)
            file.save(filepath)
            
            # Detect plant disease
            disease, confidence = detect_plant_disease(filepath)
            
            # Get disease information
            disease_info = DISEASE_DATABASE.get(disease, DISEASE_DATABASE['healthy'])
            
            # Prepare response
            result = {
                'success': True,
                'filename': filename,
                'disease': disease,
                'confidence': round(confidence * 100, 1),
                'disease_info': disease_info,
                'image_url': url_for('uploaded_file', filename=filename)
            }
            
            return jsonify(result)
        else:
            return jsonify({'error': 'Invalid file type. Please upload an image file (PNG, JPG, JPEG, GIF, BMP)'}), 400
            
    except Exception as e:
        print(f"Upload error: {e}")
        return jsonify({'error': 'An error occurred during file processing'}), 500

@app.route('/uploads/<filename>')
def uploaded_file(filename):
    """Serve uploaded files"""
    return send_from_directory(app.config['UPLOAD_FOLDER'], filename)

@app.route('/result')
def result():
    """Results page to display detection results"""
    return render_template('result.html')

@app.errorhandler(413)
def too_large(e):
    """Handle file too large error"""
    return jsonify({'error': 'File too large. Maximum size is 16MB'}), 413

if __name__ == '__main__':
    # Ensure upload directory exists
    os.makedirs(app.config['UPLOAD_FOLDER'], exist_ok=True)
    
    # Run the application
    app.run(host='0.0.0.0', port=5000, debug=True)