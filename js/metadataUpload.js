/**
 * Metadata Upload Handler
 * Handles JSON file upload, validation, and form population
 */

// Validation error types
const ValidationErrorType = {
	INVALID_JSON: 'invalid_json',
	MISSING_REQUIRED: 'missing_required',
	INVALID_TYPE: 'invalid_type',
	INVALID_STRUCTURE: 'invalid_structure'
};

/**
 * Initialize the metadata upload component
 */
function initMetadataUpload() {
	const uploadContainer = document.getElementById('metadata-upload');
	if (!uploadContainer) return;

	uploadContainer.innerHTML = `
		<div class="upload-section">
			<h3>Upload Project Metadata</h3>
			<p class="upload-description">Upload a JSON file containing your project metadata to auto-fill the form.</p>
			
			<div class="upload-area" id="drop-zone">
				<div class="upload-icon">📁</div>
				<p>Drag and drop your JSON file here, or</p>
				<label for="file-input" class="upload-btn">Choose File</label>
				<input type="file" id="file-input" accept=".json,application/json" hidden>
				<p class="file-hint">Accepted format: .json</p>
			</div>
			
			<div id="file-info" class="file-info hidden">
				<span id="file-name"></span>
				<button type="button" id="clear-file" class="btn-clear">✕</button>
			</div>
			
			<div id="validation-messages" class="validation-messages hidden"></div>
			
			<button type="button" id="upload-btn" class="btn btn-primary upload-submit hidden">
				Load Metadata
			</button>
		</div>
	`;

	setupEventListeners();
}

/**
 * Set up event listeners for file upload
 */
function setupEventListeners() {
	const dropZone = document.getElementById('drop-zone');
	const fileInput = document.getElementById('file-input');
	const uploadBtn = document.getElementById('upload-btn');
	const clearBtn = document.getElementById('clear-file');

	// Drag and drop events
	dropZone.addEventListener('dragover', handleDragOver);
	dropZone.addEventListener('dragleave', handleDragLeave);
	dropZone.addEventListener('drop', handleDrop);

	// File input change
	fileInput.addEventListener('change', handleFileSelect);

	// Upload button click
	uploadBtn.addEventListener('click', processUploadedFile);

	// Clear file button
	clearBtn.addEventListener('click', clearSelectedFile);
}

/**
 * Handle drag over event
 */
function handleDragOver(event) {
	event.preventDefault();
	event.stopPropagation();
	event.currentTarget.classList.add('drag-over');
}

/**
 * Handle drag leave event
 */
function handleDragLeave(event) {
	event.preventDefault();
	event.stopPropagation();
	event.currentTarget.classList.remove('drag-over');
}

/**
 * Handle file drop event
 */
function handleDrop(event) {
	event.preventDefault();
	event.stopPropagation();
	event.currentTarget.classList.remove('drag-over');

	const files = event.dataTransfer.files;
	if (files.length > 0) {
		handleFile(files[0]);
	}
}

/**
 * Handle file selection via input
 */
function handleFileSelect(event) {
	const files = event.target.files;
	if (files.length > 0) {
		handleFile(files[0]);
	}
}

/**
 * Process the selected file
 */
function handleFile(file) {
	// Clear previous messages
	clearValidationMessages();

	// Validate file type
	if (!file.name.endsWith('.json') && file.type !== 'application/json') {
		showValidationError([{
			type: ValidationErrorType.INVALID_STRUCTURE,
			message: 'Please upload a valid JSON file (.json extension required)'
		}]);
		return;
	}

	// Store the file for later processing
	window.selectedMetadataFile = file;

	// Update UI
	const fileInfo = document.getElementById('file-info');
	const fileName = document.getElementById('file-name');
	const uploadBtn = document.getElementById('upload-btn');

	fileName.textContent = file.name;
	fileInfo.classList.remove('hidden');
	uploadBtn.classList.remove('hidden');

	// Show success indicator
	showValidationSuccess(`File "${file.name}" selected. Click "Load Metadata" to validate and import.`);
}

/**
 * Clear selected file
 */
function clearSelectedFile() {
	window.selectedMetadataFile = null;
	
	const fileInput = document.getElementById('file-input');
	const fileInfo = document.getElementById('file-info');
	const uploadBtn = document.getElementById('upload-btn');

	fileInput.value = '';
	fileInfo.classList.add('hidden');
	uploadBtn.classList.add('hidden');
	clearValidationMessages();
}

/**
 * Process and validate the uploaded file
 */
async function processUploadedFile() {
	const file = window.selectedMetadataFile;
	if (!file) {
		showValidationError([{
			type: ValidationErrorType.INVALID_STRUCTURE,
			message: 'No file selected. Please choose a JSON file to upload.'
		}]);
		return;
	}

	const uploadBtn = document.getElementById('upload-btn');
	uploadBtn.disabled = true;
	uploadBtn.textContent = 'Validating...';

	try {
		const content = await readFileContent(file);
		const jsonData = parseJSON(content);
		
		if (!jsonData.success) {
			showValidationError([{
				type: ValidationErrorType.INVALID_JSON,
				message: `Invalid JSON format: ${jsonData.error}`
			}]);
			return;
		}

		const validationResult = await validateMetadata(jsonData.data);
		
		if (!validationResult.isValid) {
			showValidationError(validationResult.errors);
			if (validationResult.warnings.length > 0) {
				showValidationWarnings(validationResult.warnings);
			}
			return;
		}

		if (validationResult.warnings.length > 0) {
			showValidationWarnings(validationResult.warnings);
		}

		// Populate the form with valid data
		populateFormWithMetadata(jsonData.data);
		showValidationSuccess('Metadata loaded successfully! The form has been populated with your data.');

	} catch (error) {
		showValidationError([{
			type: ValidationErrorType.INVALID_STRUCTURE,
			message: `Error processing file: ${error.message}`
		}]);
	} finally {
		uploadBtn.disabled = false;
		uploadBtn.textContent = 'Load Metadata';
	}
}

/**
 * Read file content as text
 */
function readFileContent(file) {
	return new Promise((resolve, reject) => {
		const reader = new FileReader();
		reader.onload = (e) => resolve(e.target.result);
		reader.onerror = (e) => reject(new Error('Failed to read file'));
		reader.readAsText(file);
	});
}

/**
 * Parse JSON string safely
 */
function parseJSON(content) {
	try {
		const data = JSON.parse(content);
		return { success: true, data };
	} catch (error) {
		return { success: false, error: error.message };
	}
}

/**
 * Validate metadata against expected schema
 */
async function validateMetadata(data) {
	const errors = [];
	const warnings = [];

	// Check if data is an object
	if (typeof data !== 'object' || data === null || Array.isArray(data)) {
		errors.push({
			type: ValidationErrorType.INVALID_STRUCTURE,
			message: 'Metadata must be a JSON object (not an array or primitive value)'
		});
		return { isValid: false, errors, warnings };
	}

	// Load schema to get expected fields
	try {
		const schema = await retrieveFile('schemas/input.json');
		if (schema && schema.properties && schema.properties.items) {
			const schemaFields = Object.keys(schema.properties.items);
			
			// Check for required fields (projectName, projectDescription)
			const requiredFields = ['projectName', 'projectDescription'];
			for (const field of requiredFields) {
				if (!(field in data) || data[field] === null || data[field] === '') {
					errors.push({
						type: ValidationErrorType.MISSING_REQUIRED,
						field: field,
						message: `Required field "${field}" is missing or empty`
					});
				}
			}

			// Validate field types
			for (const [key, value] of Object.entries(data)) {
				if (schemaFields.includes(key)) {
					const fieldSchema = schema.properties.items[key];
					const typeValidation = validateFieldType(key, value, fieldSchema);
					if (!typeValidation.valid) {
						errors.push({
							type: ValidationErrorType.INVALID_TYPE,
							field: key,
							message: typeValidation.message
						});
					}
				} else {
					// Unknown field warning
					warnings.push({
						field: key,
						message: `Unknown field "${key}" will be ignored`
					});
				}
			}
		}
	} catch (schemaError) {
		console.warn('Could not load schema for validation:', schemaError);
		// Continue without schema validation
	}

	return {
		isValid: errors.length === 0,
		errors,
		warnings
	};
}

/**
 * Validate field type against schema
 */
function validateFieldType(fieldName, value, fieldSchema) {
	if (!fieldSchema || !fieldSchema.type) {
		return { valid: true };
	}

	const expectedType = fieldSchema.type;
	const actualType = typeof value;

	switch (expectedType) {
		case 'string':
			if (actualType !== 'string') {
				return {
					valid: false,
					message: `Field "${fieldName}" should be a string, got ${actualType}`
				};
			}
			break;
		case 'boolean':
			if (actualType !== 'boolean') {
				return {
					valid: false,
					message: `Field "${fieldName}" should be a boolean (true/false), got ${actualType}`
				};
			}
			break;
		case 'number':
		case 'integer':
			if (actualType !== 'number') {
				return {
					valid: false,
					message: `Field "${fieldName}" should be a number, got ${actualType}`
				};
			}
			break;
		case 'array':
			if (!Array.isArray(value)) {
				return {
					valid: false,
					message: `Field "${fieldName}" should be an array, got ${actualType}`
				};
			}
			break;
		case 'object':
			if (actualType !== 'object' || value === null || Array.isArray(value)) {
				return {
					valid: false,
					message: `Field "${fieldName}" should be an object, got ${Array.isArray(value) ? 'array' : actualType}`
				};
			}
			break;
	}

	return { valid: true };
}

/**
 * Populate the form with uploaded metadata
 */
function populateFormWithMetadata(data) {
	if (!window.formIOInstance) {
		console.error('Form.io instance not found');
		return;
	}

	// Set submission data on the form
	window.formIOInstance.submission = {
		data: data
	};

	// Trigger form update
	window.formIOInstance.redraw();
}

/**
 * Display validation errors
 */
function showValidationError(errors) {
	const container = document.getElementById('validation-messages');
	container.classList.remove('hidden');
	
	let html = '<div class="validation-error">';
	html += '<div class="validation-header error-header">❌ Validation Failed</div>';
	html += '<ul class="error-list">';
	
	errors.forEach(error => {
		html += `<li><strong>${error.field || 'Error'}:</strong> ${error.message}</li>`;
	});
	
	html += '</ul></div>';
	container.innerHTML = html;
}

/**
 * Display validation warnings
 */
function showValidationWarnings(warnings) {
	const container = document.getElementById('validation-messages');
	const existingContent = container.innerHTML;
	
	let html = '<div class="validation-warning">';
	html += '<div class="validation-header warning-header">⚠️ Warnings</div>';
	html += '<ul class="warning-list">';
	
	warnings.forEach(warning => {
		html += `<li><strong>${warning.field || 'Warning'}:</strong> ${warning.message}</li>`;
	});
	
	html += '</ul></div>';
	container.innerHTML = existingContent + html;
	container.classList.remove('hidden');
}

/**
 * Display success message
 */
function showValidationSuccess(message) {
	const container = document.getElementById('validation-messages');
	container.classList.remove('hidden');
	container.innerHTML = `
		<div class="validation-success">
			<div class="validation-header success-header">✅ Success</div>
			<p>${message}</p>
		</div>
	`;
}

/**
 * Clear validation messages
 */
function clearValidationMessages() {
	const container = document.getElementById('validation-messages');
	if (container) {
		container.innerHTML = '';
		container.classList.add('hidden');
	}
}

// Export functions for global use
window.initMetadataUpload = initMetadataUpload;
window.processUploadedFile = processUploadedFile;
window.clearSelectedFile = clearSelectedFile;
