/**
 * Utility functions shared across the application
 * Provides common functionality for file operations with error handling
 */

/**
 * Retrieves a file and returns its content as a JSON object
 * Implements retry logic with exponential backoff
 * @param {string} filePath - Path to the file to retrieve
 * @param {number} retryCount - Number of retry attempts (default: 3)
 * @returns {Promise<Object|null>} Parsed JSON content or null on failure
 */
async function retrieveFile(filePath, retryCount = 3) {
	const context = 'retrieveFile';
	
	if (window.Logger) {
		window.Logger.debug(context, `Fetching file: ${filePath}`);
	}

	for (let attempt = 1; attempt <= retryCount; attempt++) {
		try {
			const response = await fetch(filePath);

			// Check if the response is OK (status code 200)
			if (!response.ok) {
				throw new Error(`HTTP error! Status: ${response.status}`);
			}
			
			const data = await response.json();
			
			if (window.Logger) {
				window.Logger.info(context, `Successfully fetched file: ${filePath}`);
			}
			
			return data;
		} catch (error) {
			if (window.Logger) {
				window.Logger.warn(context, `Attempt ${attempt}/${retryCount} failed for ${filePath}`, error);
			}

			// If this was the last attempt, handle the error
			if (attempt === retryCount) {
				if (window.ErrorHandler) {
					window.ErrorHandler.handle(context, error, false);
				} else {
					console.error("There was a problem with the fetch operation:", error);
				}
				
				// Return fallback data if available for schema files
				if (window.FallbackData && filePath.includes('input.json')) {
					if (window.Logger) {
						window.Logger.info(context, 'Using fallback schema data');
					}
					return window.FallbackData.getSchema();
				}
				return null;
			}

			// Wait before retrying (exponential backoff)
			await new Promise(resolve => setTimeout(resolve, Math.pow(2, attempt) * 500));
		}
	}
}

// Make utility functions available globally
window.retrieveFile = retrieveFile;
