/**
 * SDG Comparison Module
 * 
 * This module cross-references project metadata against official UN SDG indicators
 * to evaluate a project's impact on development goals.
 * 
 * Issue #6: Develop Comparison Module for SDG Goals
 */

// Official UN SDG Indicators API endpoint
const UN_SDG_API_URL = 'https://unstats.un.org/sdgapi/v1/sdg/Goal/List?includechildren=true';

// Fallback local indicators data path
const LOCAL_INDICATORS_PATH = 'schemas/sdg-indicators.json';

/**
 * Fetches official UN SDG indicators from the API
 * Falls back to local data if API is unavailable
 * @returns {Promise<Object>} SDG indicators data
 */
async function fetchSDGIndicators() {
    try {
        // Try fetching from UN SDG API
        const response = await fetch(UN_SDG_API_URL);
        
        if (!response.ok) {
            throw new Error(`API response not ok: ${response.status}`);
        }
        
        const data = await response.json();
        return transformAPIData(data);
    } catch (error) {
        console.warn('Failed to fetch from UN SDG API, using local data:', error.message);
        
        // Fallback to local indicators file
        try {
            const localResponse = await fetch(LOCAL_INDICATORS_PATH);
            if (!localResponse.ok) {
                throw new Error('Local indicators file not found');
            }
            return await localResponse.json();
        } catch (localError) {
            console.error('Failed to load local indicators:', localError);
            return getDefaultIndicators();
        }
    }
}

/**
 * Transforms UN SDG API data into a standardized format
 * @param {Array} apiData - Raw data from UN SDG API
 * @returns {Object} Transformed indicators object
 */
function transformAPIData(apiData) {
    const indicators = {
        goals: {},
        targets: {},
        indicators: {}
    };
    
    if (!Array.isArray(apiData)) {
        return indicators;
    }
    
    apiData.forEach(goal => {
        const goalCode = goal.code;
        indicators.goals[goalCode] = {
            code: goalCode,
            title: goal.title,
            description: goal.description,
            uri: goal.uri
        };
        
        if (goal.targets && Array.isArray(goal.targets)) {
            goal.targets.forEach(target => {
                const targetCode = target.code;
                indicators.targets[targetCode] = {
                    code: targetCode,
                    title: target.title,
                    description: target.description,
                    goalCode: goalCode,
                    uri: target.uri
                };
                
                if (target.indicators && Array.isArray(target.indicators)) {
                    target.indicators.forEach(indicator => {
                        indicators.indicators[indicator.code] = {
                            code: indicator.code,
                            description: indicator.description,
                            targetCode: targetCode,
                            goalCode: goalCode,
                            uri: indicator.uri
                        };
                    });
                }
            });
        }
    });
    
    return indicators;
}

/**
 * Returns default indicators structure when API and local file fail
 * @returns {Object} Default indicators structure
 */
function getDefaultIndicators() {
    return {
        goals: {},
        targets: {},
        indicators: {},
        error: 'Unable to load SDG indicators data'
    };
}

/**
 * Parses the goal and target from a description string
 * @param {string} description - Description like "Goal 1, Target 1.1"
 * @returns {Object} Parsed goal and target info
 */
function parseGoalTarget(description) {
    const result = {
        goal: null,
        target: null
    };
    
    if (!description) return result;
    
    // Match patterns like "Goal 1, Target 1.1" or "Goal 13, Target 13.1"
    const goalMatch = description.match(/Goal\s+(\d+)/i);
    const targetMatch = description.match(/Target\s+(\d+\.[\da-zA-Z]+)/i);
    
    if (goalMatch) {
        result.goal = parseInt(goalMatch[1]);
    }
    
    if (targetMatch) {
        result.target = targetMatch[1];
    }
    
    return result;
}

/**
 * Extracts SDG-related fields from form submission data
 * @param {Object} formData - Form submission data
 * @param {Object} schema - Form schema with field descriptions
 * @returns {Array} Array of selected SDG indicators
 */
function extractSelectedIndicators(formData, schema) {
    const selectedIndicators = [];
    const properties = schema.properties?.items || {};
    
    for (const [fieldName, fieldValue] of Object.entries(formData)) {
        // Skip non-boolean fields or false values
        if (typeof fieldValue !== 'boolean' || fieldValue !== true) {
            continue;
        }
        
        // Get the field schema to extract goal/target info
        const fieldSchema = properties[fieldName];
        if (!fieldSchema || !fieldSchema.description) {
            continue;
        }
        
        const { goal, target } = parseGoalTarget(fieldSchema.description);
        
        if (goal && target) {
            selectedIndicators.push({
                field: fieldName,
                goal: goal,
                target: target,
                description: fieldSchema.description,
                indicatorDescription: fieldName.replace('Does your project address: ', '')
            });
        }
    }
    
    return selectedIndicators;
}

/**
 * Groups selected indicators by SDG goal
 * @param {Array} selectedIndicators - Array of selected indicators
 * @returns {Object} Indicators grouped by goal
 */
function groupByGoal(selectedIndicators) {
    const grouped = {};
    
    selectedIndicators.forEach(indicator => {
        const goalKey = `Goal ${indicator.goal}`;
        
        if (!grouped[goalKey]) {
            grouped[goalKey] = {
                goalNumber: indicator.goal,
                targets: {},
                indicatorCount: 0
            };
        }
        
        const targetKey = `Target ${indicator.target}`;
        if (!grouped[goalKey].targets[targetKey]) {
            grouped[goalKey].targets[targetKey] = [];
        }
        
        grouped[goalKey].targets[targetKey].push(indicator.indicatorDescription);
        grouped[goalKey].indicatorCount++;
    });
    
    return grouped;
}

/**
 * Compares project metadata against official UN SDG indicators
 * @param {Object} formData - Form submission data
 * @param {Object} schema - Form schema with field descriptions
 * @returns {Promise<Object>} Comparison result JSON
 */
async function compareWithSDGIndicators(formData, schema) {
    // Fetch official SDG indicators
    const officialIndicators = await fetchSDGIndicators();
    
    // Extract selected indicators from form data
    const selectedIndicators = extractSelectedIndicators(formData, schema);
    
    // Group by goals
    const groupedByGoal = groupByGoal(selectedIndicators);
    
    // Build comparison result
    const comparisonResult = {
        metadata: {
            generatedAt: new Date().toISOString(),
            projectName: formData.projectName || 'Unnamed Project',
            projectDescription: formData.projectDescription || '',
            totalSelectedIndicators: selectedIndicators.length,
            goalsAddressed: Object.keys(groupedByGoal).length
        },
        summary: {
            goalsImpacted: Object.keys(groupedByGoal).map(key => ({
                goal: key,
                goalNumber: groupedByGoal[key].goalNumber,
                indicatorCount: groupedByGoal[key].indicatorCount,
                targetsAddressed: Object.keys(groupedByGoal[key].targets).length
            }))
        },
        detailedComparison: [],
        officialSDGReference: {
            source: 'UN Sustainable Development Goals',
            apiEndpoint: UN_SDG_API_URL,
            dataAvailable: !officialIndicators.error
        }
    };
    
    // Build detailed comparison for each goal
    for (const [goalKey, goalData] of Object.entries(groupedByGoal)) {
        const goalNumber = goalData.goalNumber.toString();
        const officialGoal = officialIndicators.goals?.[goalNumber];
        
        const goalComparison = {
            goal: goalKey,
            goalNumber: goalData.goalNumber,
            officialTitle: officialGoal?.title || `SDG ${goalNumber}`,
            officialDescription: officialGoal?.description || '',
            projectAlignment: {
                targetsAddressed: Object.keys(goalData.targets).length,
                indicators: []
            }
        };
        
        for (const [targetKey, indicators] of Object.entries(goalData.targets)) {
            const targetCode = targetKey.replace('Target ', '');
            const officialTarget = officialIndicators.targets?.[targetCode];
            
            goalComparison.projectAlignment.indicators.push({
                target: targetKey,
                targetCode: targetCode,
                officialTargetTitle: officialTarget?.title || '',
                projectIndicators: indicators,
                matchCount: indicators.length
            });
        }
        
        comparisonResult.detailedComparison.push(goalComparison);
    }
    
    // Sort by goal number
    comparisonResult.detailedComparison.sort((a, b) => a.goalNumber - b.goalNumber);
    comparisonResult.summary.goalsImpacted.sort((a, b) => a.goalNumber - b.goalNumber);
    
    return comparisonResult;
}

/**
 * Generates and displays the comparison JSON
 * @param {Object} formData - Form submission data
 */
async function generateComparisonJson(formData) {
    try {
        // Show loading indicator
        const resultArea = document.getElementById('comparison-result');
        if (resultArea) {
            resultArea.value = 'Generating comparison... Please wait.';
        }
        
        // Fetch schema
        const schema = await retrieveFile('schemas/input.json');
        
        if (!schema) {
            throw new Error('Failed to load schema');
        }
        
        // Generate comparison
        const comparison = await compareWithSDGIndicators(formData, schema);
        
        // Display result
        const jsonString = JSON.stringify(comparison, null, 2);
        if (resultArea) {
            resultArea.value = jsonString;
        }
        
        return comparison;
    } catch (error) {
        console.error('Error generating comparison:', error);
        const resultArea = document.getElementById('comparison-result');
        if (resultArea) {
            resultArea.value = JSON.stringify({
                error: 'Failed to generate comparison',
                message: error.message
            }, null, 2);
        }
        return null;
    }
}

/**
 * Downloads the comparison result as a JSON file
 * @param {Event} event - Click event
 */
async function downloadComparisonFile(event) {
    event.preventDefault();
    
    const comparisonJson = document.getElementById('comparison-result').value;
    
    try {
        const jsonObject = JSON.parse(comparisonJson);
        const jsonString = JSON.stringify(jsonObject, null, 2);
        const blob = new Blob([jsonString], { type: 'application/json' });
        
        const link = document.createElement('a');
        link.href = URL.createObjectURL(blob);
        
        // Generate filename with project name and timestamp
        const projectName = jsonObject.metadata?.projectName || 'project';
        const timestamp = new Date().toISOString().split('T')[0];
        link.download = `sdg-comparison-${projectName.replace(/\s+/g, '-').toLowerCase()}-${timestamp}.json`;
        
        link.click();
    } catch (error) {
        console.error('Error downloading comparison file:', error);
        alert('Error downloading file. Please ensure a valid comparison has been generated.');
    }
}

/**
 * Copies comparison result to clipboard
 * @param {Event} event - Click event
 */
async function copyComparisonToClipboard(event) {
    event.preventDefault();
    
    const textArea = document.getElementById('comparison-result');
    textArea.select();
    document.execCommand('copy');
    
    // Visual feedback
    const button = event.target;
    const originalText = button.textContent;
    button.textContent = 'Copied!';
    setTimeout(() => {
        button.textContent = originalText;
    }, 2000);
}

/**
 * Triggers comparison generation from form data
 * Called when user clicks the "Generate Comparison" button
 */
async function triggerComparison() {
    if (window.formIOInstance) {
        const formData = window.formIOInstance.submission?.data || {};
        await generateComparisonJson(formData);
    } else {
        console.error('Form instance not found');
        const resultArea = document.getElementById('comparison-result');
        if (resultArea) {
            resultArea.value = JSON.stringify({
                error: 'Form not loaded',
                message: 'Please fill out the form first'
            }, null, 2);
        }
    }
}

// Export functions for global access
window.generateComparisonJson = generateComparisonJson;
window.downloadComparisonFile = downloadComparisonFile;
window.copyComparisonToClipboard = copyComparisonToClipboard;
window.triggerComparison = triggerComparison;
window.compareWithSDGIndicators = compareWithSDGIndicators;
