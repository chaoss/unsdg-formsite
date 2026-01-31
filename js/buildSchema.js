import fs from 'fs';
import path from 'path';

const LOG_PREFIX = '[BuildSchema]';

/**
 * Logs messages with timestamp
 * @param {string} level - Log level
 * @param {string} message - Log message
 * @param {any} data - Optional data to log
 */
function log(level, message, data = null) {
    const timestamp = new Date().toISOString();
    const formattedMessage = `${timestamp} ${LOG_PREFIX} [${level}] ${message}`;
    
    if (data) {
        console[level.toLowerCase()](formattedMessage, data);
    } else {
        console[level.toLowerCase()](formattedMessage);
    }
}

/**
 * Fetches data from SDG API with retry logic
 * @param {number} retryCount - Number of retries
 * @returns {Promise<Array>} - API data
 */
async function getAPIData(retryCount = 3) {
    const url = 'https://unstats.un.org/sdgapi/v1/sdg/Indicator/List';
    
    for (let attempt = 1; attempt <= retryCount; attempt++) {
        try {
            log('INFO', `Fetching SDG API data (attempt ${attempt}/${retryCount})`);
            
            const controller = new AbortController();
            const timeoutId = setTimeout(() => controller.abort(), 30000); // 30 second timeout
            
            const response = await fetch(url, { signal: controller.signal });
            clearTimeout(timeoutId);
            
            if (!response.ok) {
                throw new Error(`HTTP error! Status: ${response.status}`);
            }
            
            const data = await response.json();
            log('INFO', `Successfully fetched SDG data`, { indicatorCount: data.length });
            return data;
        } catch (error) {
            log('WARN', `Attempt ${attempt}/${retryCount} failed`, { error: error.message });
            
            if (attempt === retryCount) {
                log('ERROR', 'All retry attempts exhausted for SDG API');
                throw error;
            }
            
            // Exponential backoff
            const delay = Math.pow(2, attempt) * 1000;
            log('INFO', `Waiting ${delay}ms before retry...`);
            await new Promise(resolve => setTimeout(resolve, delay));
        }
    }
}

/**
 * Fetches series data for a specific indicator with retry logic
 * @param {string} indicatorCode - Indicator code
 * @param {number} retryCount - Number of retries
 * @returns {Promise<Array>} - Series data
 */
async function getSeriesData(indicatorCode, retryCount = 2) {
    const url = `https://unstats.un.org/sdgapi/v1/sdg/Indicator/${indicatorCode}/Series/List`;
    
    for (let attempt = 1; attempt <= retryCount; attempt++) {
        try {
            const controller = new AbortController();
            const timeoutId = setTimeout(() => controller.abort(), 15000); // 15 second timeout
            
            const response = await fetch(url, { signal: controller.signal });
            clearTimeout(timeoutId);
            
            if (!response.ok) {
                throw new Error(`HTTP error! Status: ${response.status}`);
            }
            
            const data = await response.json();
            return data.series || [];
        } catch (error) {
            log('WARN', `Failed to fetch series for ${indicatorCode} (attempt ${attempt}/${retryCount})`, { error: error.message });
            
            if (attempt === retryCount) {
                // Return empty array instead of throwing to allow process to continue
                return [];
            }
            
            await new Promise(resolve => setTimeout(resolve, Math.pow(2, attempt) * 500));
        }
    }
    return [];
}

async function buildSchemaFromSDGData(sdgData) {
    log('INFO', 'Building schema from SDG data', { indicatorCount: sdgData.length });
    
    const schema = {
        "$schema": "http://json-schema.org/draft-04/schema#",
        "title": "SDG Project Assessment Form",
        "description": "Assessment form to determine which Sustainable Development Goals your project addresses",
        "type": "object",
        "properties": {
            "items": {}
        },
        "required": [],
        "additionalProperties": false
    };

    const properties = {};

    properties.projectName = {
        "type": "string",
        "description": "Name of your project"
    };

    properties.projectDescription = {
        "type": "string",
        "description": "Brief description of your project"
    };

    schema.required.push("projectName", "projectDescription");

    let processedCount = 0;
    let errorCount = 0;

    for (const indicator of sdgData) {
        try {
            log('DEBUG', `Processing indicator ${indicator.code}`);
            
            const fieldKey = `sdg_${indicator.code.replace(/\./g, '_')}`;
            
            properties[`Does your project address: ${indicator.description}`] = {
                "type": "boolean",
                "description": `Goal ${indicator.goal}, Target ${indicator.target}`
            };

            if (indicator.series && indicator.series.length > 0) {
                const seriesData = await getSeriesData(indicator.code);
                
                if (seriesData.length > 0) {
                    seriesData.forEach((series, index) => {
                        const seriesKey = `${fieldKey}_series_${index + 1}`;
                        
                        properties[`Does your project address: ${series.description}`] = {
                            "type": "boolean",
                            "description": `Series ${index + 1} of indicator ${indicator.code}?`
                        };
                    });
                }

                // Rate limiting to avoid overwhelming the API
                await new Promise(resolve => setTimeout(resolve, 100));
            }
            
            processedCount++;
        } catch (error) {
            errorCount++;
            log('WARN', `Error processing indicator ${indicator.code}`, { error: error.message });
            // Continue processing other indicators
        }
    }

    log('INFO', 'Schema building complete', { processedCount, errorCount, totalProperties: Object.keys(properties).length });

    schema.properties.items = properties;
    
    return schema;
}

async function writeJSONFile(schema) {
    try {
        const filePath = path.join('../schemas', 'input.json');
        const schemaString = JSON.stringify(schema, null, 2);
        
        fs.writeFileSync(filePath, schemaString, 'utf8');
        log('INFO', 'Schema has been successfully written to file', { filePath });
    } catch (error) {
        log('ERROR', 'Error writing schema file', { error: error.message });
        throw error;
    }
}

async function buildSchema() {
    log('INFO', '=== Starting schema build process ===');
    const startTime = Date.now();
    
    try {
        const apiData = await getAPIData();
        const schema = await buildSchemaFromSDGData(apiData);
        
        await writeJSONFile(schema);
        
        const duration = Date.now() - startTime;
        log('INFO', `=== Schema build completed successfully ===`, { durationMs: duration });
        
        return schema;
    } catch (error) {
        const duration = Date.now() - startTime;
        log('ERROR', '=== Schema build failed ===', { error: error.message, durationMs: duration });
        throw error;
    }
}

buildSchema().catch((error) => {
    log('ERROR', 'Fatal error in buildSchema', { error: error.message });
    process.exit(1);
});
