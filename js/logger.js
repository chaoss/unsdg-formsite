/**
 * Logger utility for debugging and error tracking
 * Provides structured logging without exposing sensitive information
 */

const LogLevel = {
	DEBUG: 0,
	INFO: 1,
	WARN: 2,
	ERROR: 3
};

const Logger = {
	// Set to INFO in production, DEBUG in development
	currentLevel: LogLevel.INFO,

	/**
	 * Formats a log message with timestamp and level
	 * @param {string} level - Log level
	 * @param {string} context - Context/module name
	 * @param {string} message - Log message
	 * @returns {string} Formatted log message
	 */
	formatMessage(level, context, message) {
		const timestamp = new Date().toISOString();
		return `[${timestamp}] [${level}] [${context}] ${message}`;
	},

	/**
	 * Sanitizes data to remove sensitive information before logging
	 * @param {any} data - Data to sanitize
	 * @returns {any} Sanitized data
	 */
	sanitize(data) {
		if (!data) return data;

		const sensitiveKeys = ['password', 'token', 'apiKey', 'secret', 'authorization', 'cookie'];
		
		if (typeof data === 'object') {
			const sanitized = Array.isArray(data) ? [...data] : { ...data };
			
			for (const key in sanitized) {
				if (sensitiveKeys.some(sensitive => key.toLowerCase().includes(sensitive))) {
					sanitized[key] = '[REDACTED]';
				} else if (typeof sanitized[key] === 'object') {
					sanitized[key] = this.sanitize(sanitized[key]);
				}
			}
			return sanitized;
		}
		return data;
	},

	/**
	 * Debug level logging
	 * @param {string} context - Context/module name
	 * @param {string} message - Log message
	 * @param {any} data - Optional data to log
	 */
	debug(context, message, data = null) {
		if (this.currentLevel <= LogLevel.DEBUG) {
			const formattedMessage = this.formatMessage('DEBUG', context, message);
			if (data) {
				console.debug(formattedMessage, this.sanitize(data));
			} else {
				console.debug(formattedMessage);
			}
		}
	},

	/**
	 * Info level logging
	 * @param {string} context - Context/module name
	 * @param {string} message - Log message
	 * @param {any} data - Optional data to log
	 */
	info(context, message, data = null) {
		if (this.currentLevel <= LogLevel.INFO) {
			const formattedMessage = this.formatMessage('INFO', context, message);
			if (data) {
				console.info(formattedMessage, this.sanitize(data));
			} else {
				console.info(formattedMessage);
			}
		}
	},

	/**
	 * Warning level logging
	 * @param {string} context - Context/module name
	 * @param {string} message - Log message
	 * @param {any} data - Optional data to log
	 */
	warn(context, message, data = null) {
		if (this.currentLevel <= LogLevel.WARN) {
			const formattedMessage = this.formatMessage('WARN', context, message);
			if (data) {
				console.warn(formattedMessage, this.sanitize(data));
			} else {
				console.warn(formattedMessage);
			}
		}
	},

	/**
	 * Error level logging
	 * @param {string} context - Context/module name
	 * @param {string} message - Log message
	 * @param {Error|any} error - Error object or data
	 */
	error(context, message, error = null) {
		if (this.currentLevel <= LogLevel.ERROR) {
			const formattedMessage = this.formatMessage('ERROR', context, message);
			if (error) {
				// Only log safe error information
				const safeError = {
					message: error.message || String(error),
					name: error.name || 'Error',
					// Avoid logging full stack in production
					...(this.currentLevel === LogLevel.DEBUG && { stack: error.stack })
				};
				console.error(formattedMessage, safeError);
			} else {
				console.error(formattedMessage);
			}
		}
	},

	/**
	 * Set the logging level
	 * @param {number} level - Log level from LogLevel enum
	 */
	setLevel(level) {
		this.currentLevel = level;
	}
};

// Make Logger available globally
window.Logger = Logger;
window.LogLevel = LogLevel;
