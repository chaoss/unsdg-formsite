/**
 * Error Handler utility for managing application errors
 * Provides user-friendly error messages and fallback mechanisms
 */

const ErrorType = {
	NETWORK: 'NETWORK',
	API: 'API',
	VALIDATION: 'VALIDATION',
	FILE_OPERATION: 'FILE_OPERATION',
	FORM: 'FORM',
	UNKNOWN: 'UNKNOWN'
};

const ErrorMessages = {
	NETWORK: {
		title: 'Connection Error',
		message: 'Unable to connect to the server. Please check your internet connection and try again.',
		action: 'Retry'
	},
	API: {
		title: 'Service Unavailable',
		message: 'The service is temporarily unavailable. We are using cached data. Please try again later for the latest information.',
		action: 'Use Cached Data'
	},
	VALIDATION: {
		title: 'Validation Error',
		message: 'Please check your input and ensure all required fields are filled correctly.',
		action: 'Review Form'
	},
	FILE_OPERATION: {
		title: 'File Operation Failed',
		message: 'Unable to complete the file operation. Please try again.',
		action: 'Retry'
	},
	FORM: {
		title: 'Form Error',
		message: 'There was an issue with the form. Please refresh the page and try again.',
		action: 'Refresh'
	},
	UNKNOWN: {
		title: 'Unexpected Error',
		message: 'An unexpected error occurred. Please try again or contact support if the issue persists.',
		action: 'Retry'
	}
};

const ErrorHandler = {
	/**
	 * Categorizes an error based on its properties
	 * @param {Error} error - The error object
	 * @returns {string} Error type from ErrorType enum
	 */
	categorizeError(error) {
		if (!error) return ErrorType.UNKNOWN;

		const errorMessage = error.message?.toLowerCase() || '';
		const errorName = error.name?.toLowerCase() || '';

		// Network errors
		if (
			errorName === 'typeerror' && errorMessage.includes('fetch') ||
			errorMessage.includes('network') ||
			errorMessage.includes('connection') ||
			errorMessage.includes('offline') ||
			errorMessage.includes('timeout')
		) {
			return ErrorType.NETWORK;
		}

		// API errors (HTTP status codes)
		if (
			errorMessage.includes('response') ||
			errorMessage.includes('status') ||
			errorMessage.includes('api') ||
			errorMessage.includes('500') ||
			errorMessage.includes('503') ||
			errorMessage.includes('404')
		) {
			return ErrorType.API;
		}

		// Validation errors
		if (
			errorMessage.includes('validation') ||
			errorMessage.includes('required') ||
			errorMessage.includes('invalid')
		) {
			return ErrorType.VALIDATION;
		}

		// File operation errors
		if (
			errorMessage.includes('file') ||
			errorMessage.includes('download') ||
			errorMessage.includes('upload') ||
			errorMessage.includes('blob')
		) {
			return ErrorType.FILE_OPERATION;
		}

		// Form errors
		if (
			errorMessage.includes('form') ||
			errorMessage.includes('submit') ||
			errorMessage.includes('component')
		) {
			return ErrorType.FORM;
		}

		return ErrorType.UNKNOWN;
	},

	/**
	 * Gets user-friendly error information
	 * @param {Error} error - The error object
	 * @returns {object} User-friendly error information
	 */
	getUserFriendlyError(error) {
		const errorType = this.categorizeError(error);
		return {
			type: errorType,
			...ErrorMessages[errorType]
		};
	},

	/**
	 * Handles an error with logging and user notification
	 * @param {string} context - Context where error occurred
	 * @param {Error} error - The error object
	 * @param {boolean} showNotification - Whether to show UI notification
	 * @returns {object} Error handling result with type and user message
	 */
	handle(context, error, showNotification = true) {
		// Log the error
		if (window.Logger) {
			window.Logger.error(context, 'Error occurred', error);
		} else {
			console.error(`[${context}] Error:`, error);
		}

		const userError = this.getUserFriendlyError(error);

		// Show notification if requested
		if (showNotification) {
			this.showNotification(userError);
		}

		return userError;
	},

	/**
	 * Shows a notification modal to the user
	 * @param {object} errorInfo - Error information object
	 */
	showNotification(errorInfo) {
		// Check if notification modal already exists
		let modal = document.getElementById('error-notification-modal');
		
		if (!modal) {
			modal = this.createNotificationModal();
		}

		// Update modal content
		const titleEl = modal.querySelector('.error-modal-title');
		const messageEl = modal.querySelector('.error-modal-message');
		const actionBtn = modal.querySelector('.error-modal-action');

		if (titleEl) titleEl.textContent = errorInfo.title;
		if (messageEl) messageEl.textContent = errorInfo.message;
		if (actionBtn) actionBtn.textContent = errorInfo.action || 'OK';

		// Show modal
		modal.style.display = 'flex';

		// Log that notification was shown
		if (window.Logger) {
			window.Logger.info('ErrorHandler', 'Notification shown to user', { type: errorInfo.type });
		}
	},

	/**
	 * Creates the notification modal element
	 * @returns {HTMLElement} The modal element
	 */
	createNotificationModal() {
		const modal = document.createElement('div');
		modal.id = 'error-notification-modal';
		modal.className = 'error-modal-overlay';
		modal.innerHTML = `
			<div class="error-modal-content">
				<div class="error-modal-icon">⚠️</div>
				<h3 class="error-modal-title">Error</h3>
				<p class="error-modal-message">An error occurred.</p>
				<button class="error-modal-action btn btn-primary">OK</button>
			</div>
		`;

		// Add close functionality
		const actionBtn = modal.querySelector('.error-modal-action');
		actionBtn.addEventListener('click', () => {
			modal.style.display = 'none';
		});

		// Close on overlay click
		modal.addEventListener('click', (e) => {
			if (e.target === modal) {
				modal.style.display = 'none';
			}
		});

		document.body.appendChild(modal);
		return modal;
	},

	/**
	 * Shows a success notification
	 * @param {string} title - Success title
	 * @param {string} message - Success message
	 */
	showSuccess(title, message) {
		let modal = document.getElementById('error-notification-modal');
		
		if (!modal) {
			modal = this.createNotificationModal();
		}

		const iconEl = modal.querySelector('.error-modal-icon');
		const titleEl = modal.querySelector('.error-modal-title');
		const messageEl = modal.querySelector('.error-modal-message');
		const actionBtn = modal.querySelector('.error-modal-action');

		if (iconEl) iconEl.textContent = '✅';
		if (titleEl) titleEl.textContent = title;
		if (messageEl) messageEl.textContent = message;
		if (actionBtn) actionBtn.textContent = 'OK';

		modal.style.display = 'flex';
	},

	/**
	 * Hides the notification modal
	 */
	hideNotification() {
		const modal = document.getElementById('error-notification-modal');
		if (modal) {
			modal.style.display = 'none';
		}
	}
};

// Fallback data for when API is unavailable
const FallbackData = {
	// Default schema structure when API fails
	defaultSchema: {
		"$schema": "http://json-schema.org/draft-04/schema#",
		"title": "UN SDG Project Assessment Form",
		"description": "Assessment form to determine which Sustainable Development Goals your project addresses. (Note: Using cached version - some data may not be current)",
		"type": "object",
		"properties": {
			"items": {
				"projectName": {
					"type": "string",
					"description": "Name of your project"
				},
				"projectDescription": {
					"type": "string",
					"description": "Brief description of your project"
				}
			}
		},
		"required": ["projectName", "projectDescription"],
		"additionalProperties": false
	},

	/**
	 * Gets fallback schema data
	 * @returns {object} Fallback schema
	 */
	getSchema() {
		if (window.Logger) {
			window.Logger.warn('FallbackData', 'Using fallback schema data');
		}
		return this.defaultSchema;
	}
};

// Make utilities available globally
window.ErrorHandler = ErrorHandler;
window.ErrorType = ErrorType;
window.FallbackData = FallbackData;
