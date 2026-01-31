// Note: retrieveFile function is defined in utils.js

function isMultiSelect(obj) {
	for (const key in obj) {
	  if (typeof obj[key] !== 'boolean') {
		return false;
	  }
	}
	return true; // Returns true if all values are booleans
}

// Convert from dictionary to array
function getSelectedOptions(options) {
  let selectedOptions = [];

  for (let key in options) {
	  if(options[key]) {
		  selectedOptions.push(key);
	  }
  }
  return selectedOptions;
}

// Populates fields with form data
function populateObject(data, schema) {
	let reorderedObject = {}

	// Array of fields following proper order of fields in schema
	const fields = Object.keys(schema.properties.items);

	for (const key of fields) {
		let value = data[key];

		// Adjusts value accordingly if multi-select field
		if((typeof value === "object" && isMultiSelect(value))) {
			value = getSelectedOptions(value);
		}

		reorderedObject[key] = value;
	}

	return reorderedObject;
}

async function populateUnsdgJson(data) {
	const context = 'populateUnsdgJson';
	const filePath = "schemas/input.json";

	try {
		// Retrieves schema with fields in correct order
		const schema = await retrieveFile(filePath);
		let unsdgJson = {};

		// Populates fields with form data
		if (schema) {
			unsdgJson = populateObject(data, schema);
			if (window.Logger) {
				window.Logger.info(context, 'Successfully populated UNSDG JSON');
			}
		} else {
			throw new Error("Failed to retrieve schema data");
		}

		return unsdgJson;
	} catch (error) {
		if (window.Logger) {
			window.Logger.error(context, 'Failed to populate UNSDG JSON', error);
		} else {
			console.error("Failed to populate UNSDG JSON:", error);
		}
		return data; // Return original data as fallback
	}
}

// Creates code.json object
async function createUnsdgJson(data) {
	const context = 'createUnsdgJson';
	
	try {
		if (window.Logger) {
			window.Logger.info(context, 'Creating UNSDG JSON from form data');
		}

		delete data.submit;
		const jsonData = await populateUnsdgJson(data);

		const jsonString = JSON.stringify(jsonData, null, 2);
		document.getElementById("json-result").value = jsonString;

		if (window.Logger) {
			window.Logger.info(context, 'UNSDG JSON created successfully');
		}
	} catch (error) {
		if (window.ErrorHandler) {
			window.ErrorHandler.handle(context, error, true);
		} else {
			console.error('Error creating UNSDG JSON:', error);
		}
	}
}

// Copies code.json to clipboard
async function copyToClipboard(event){
	const context = 'copyToClipboard';
	event.preventDefault();

	try {
		var textArea = document.getElementById("json-result");
		
		if (!textArea.value || textArea.value.trim() === '') {
			throw new Error('No data to copy. Please submit the form first.');
		}

		textArea.select();
		document.execCommand("copy");

		if (window.Logger) {
			window.Logger.info(context, 'Data copied to clipboard successfully');
		}

		if (window.ErrorHandler) {
			window.ErrorHandler.showSuccess('Copied!', 'Data has been copied to clipboard.');
		}
	} catch (error) {
		if (window.ErrorHandler) {
			window.ErrorHandler.handle(context, error, true);
		} else {
			console.error('Error copying to clipboard:', error);
		}
	}
}

// Triggers email(mailtolink)
async function emailFile(event) {
	const context = 'emailFile';
	event.preventDefault();

	try {
		const codeJson = document.getElementById("json-result").value;
		
		if (!codeJson || codeJson.trim() === '') {
			throw new Error('No data to email. Please submit the form first.');
		}

		const jsonObject = JSON.parse(codeJson);
		
		const cleanData = {...jsonObject};
		delete cleanData.submit;

		const jsonString = JSON.stringify(cleanData, null, 2);

		const subject = "unsdg.json Generator Results";
		const body = `Hello,\n\nHere are the unsdg.json results:\n\n${jsonString}\n\nThank you!`;

		const recipients = ["unsdg@chaoss.community"];

		const mailtoLink = `mailto:${recipients}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;

		window.location.href = mailtoLink;

		if (window.Logger) {
			window.Logger.info(context, 'Email client opened successfully');
		}
	} catch (error) {
		if (window.ErrorHandler) {
			window.ErrorHandler.handle(context, error, true);
		} else {
			console.error("Error preparing email:", error);
		}
	}
}

// Triggers local file download
async function downloadFile(event) {
	const context = 'downloadFile';
	event.preventDefault();

	try {
		const codeJson = document.getElementById("json-result").value;
		
		if (!codeJson || codeJson.trim() === '') {
			throw new Error('No data to download. Please submit the form first.');
		}

		const jsonObject = JSON.parse(codeJson);
		const jsonString = JSON.stringify(jsonObject, null, 2);
		const blob = new Blob([jsonString], { type: "application/json" });

		// Create anchor element and create download link
		const link = document.createElement("a");
		link.href = URL.createObjectURL(blob);
		link.download = "unsdg.json";

		// Trigger the download
		link.click();

		// Clean up the URL object
		URL.revokeObjectURL(link.href);

		if (window.Logger) {
			window.Logger.info(context, 'File downloaded successfully');
		}

		if (window.ErrorHandler) {
			window.ErrorHandler.showSuccess('Downloaded!', 'File has been downloaded successfully.');
		}
	} catch (error) {
		if (window.ErrorHandler) {
			window.ErrorHandler.handle(context, error, true);
		} else {
			console.error('Error downloading file:', error);
		}
	}
}

window.downloadFile = downloadFile;
window.copyToClipboard = copyToClipboard;
window.emailFile = emailFile;
window.createUnsdgJson = createUnsdgJson