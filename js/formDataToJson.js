// Retrieves file and returns as json object
async function retrieveFile(filePath) {
	try {
		const response = await fetch(filePath);

		if (!response.ok) {
			throw new Error("Network response was not ok");
		}
		// Returns file contents in a json format
		return await response.json();
	} catch (error) {
		console.error("There was a problem with the fetch operation:", error);
		return null;
	}
}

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
	const filePath = "schemas/input.json";

	// Retrieves schema with fields in correct order
	const schema = await retrieveFile(filePath);
	let unsdgJson = {};

	// Populates fields with form data
	if (schema) {
		unsdgJson = populateObject(data, schema);
	} else {
		console.error("Failed to retrieve JSON data.");
	}

	return unsdgJson;
}

// Creates code.json object
async function createUnsdgJson(data) {
	delete data.submit;
	const jsonData = await populateUnsdgJson(data);

	const jsonString = JSON.stringify(jsonData, null, 2);
	document.getElementById("json-result").value = jsonString;
	showNotificationModal("Form data generated successfully!", 'success');
}

// Shows notification modal with message and type
function showNotificationModal(message, type = 'info') {
	const modal = document.getElementById('notification-modal');
	const messageEl = modal.querySelector('.notification-message');
	
	// Remove previous type classes
	modal.classList.remove('success', 'error', 'info');
	modal.classList.add(type);
	
	messageEl.textContent = message;
	modal.setAttribute('aria-hidden', 'false');
	
	// Auto-hide after 4 seconds
	setTimeout(() => {
		closeNotificationModal();
	}, 4000);
}

// Closes notification modal
function closeNotificationModal() {
	const modal = document.getElementById('notification-modal');
	modal.setAttribute('aria-hidden', 'true');
}

// Adds visual feedback to button
function addButtonFeedback(button, success = true) {
	const originalClasses = button.className;
	const feedbackClass = success ? 'success' : 'error';
	const feedbackText = success ? '✓' : '✕';
	
	button.classList.add(feedbackClass);
	const feedbackSpan = button.querySelector('.btn-feedback');
	if (feedbackSpan) {
		feedbackSpan.textContent = feedbackText;
	}
	
	setTimeout(() => {
		button.className = originalClasses;
		if (feedbackSpan) {
			feedbackSpan.textContent = '';
		}
	}, 1500);
}

// Copies code.json to clipboard
async function copyToClipboard(event){
	event.preventDefault();
	const button = event.currentTarget;

	try {
		const textArea = document.getElementById("json-result");
		const text = textArea.value;
		
		if (!text || text.trim() === '') {
			showNotificationModal("No data to copy. Please submit the form first.", 'error');
			addButtonFeedback(button, false);
			return;
		}

		// Use modern Clipboard API with fallback
		if (navigator.clipboard && window.isSecureContext) {
			await navigator.clipboard.writeText(text);
		} else {
			// Fallback for older browsers
			textArea.select();
			document.execCommand("copy");
		}
		
		showNotificationModal("Copied to clipboard!", 'success');
		addButtonFeedback(button, true);
	} catch (error) {
		console.error("Failed to copy:", error);
		showNotificationModal("Failed to copy. Please try selecting and copying manually.", 'error');
		addButtonFeedback(button, false);
	}
}

// Triggers email(mailtolink)
async function emailFile(event) {
	event.preventDefault();
	const button = event.currentTarget;

	const codeJson = document.getElementById("json-result").value;
	
	if (!codeJson || codeJson.trim() === '') {
		showNotificationModal("No data to email. Please submit the form first.", 'error');
		addButtonFeedback(button, false);
		return;
	}
	
	try {
		const jsonObject = JSON.parse(codeJson);
		const cleanData = {...jsonObject};
		delete cleanData.submit;

		const jsonString = JSON.stringify(cleanData, null, 2);

		const subject = "unsdg.json Generator Results";
		const body = `Hello,\n\nHere are the unsdg.json results:\n\n${jsonString}\n\nThank you!`;

		const recipients = ["unsdg@chaoss.community"];

		const mailtoLink = `mailto:${recipients}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;

		window.location.href = mailtoLink;

		showNotificationModal("Opening email client...", 'info');
		addButtonFeedback(button, true);
		console.log("Email client opened");
	} catch (error) {
		console.error("Error preparing email:", error);
		showNotificationModal("Error preparing email. Please try again or copy the data manually.", 'error');
		addButtonFeedback(button, false);
	}
}

// Triggers local file download
async function downloadFile(event) {
	event.preventDefault();
	const button = event.currentTarget;

	const codeJson = document.getElementById("json-result").value;
	
	if (!codeJson || codeJson.trim() === '') {
		showNotificationModal("No data to download. Please submit the form first.", 'error');
		addButtonFeedback(button, false);
		return;
	}

	try {
		const jsonObject = JSON.parse(codeJson);
		const jsonString = JSON.stringify(jsonObject, null, 2);
		const blob = new Blob([jsonString], { type: "application/json" });

		// Create anchor element and create download link
		const link = document.createElement("a");
		link.href = URL.createObjectURL(blob);
		link.download = "unsdg.json";

		// Trigger the download
		link.click();
		
		// Clean up
		URL.revokeObjectURL(link.href);
		
		showNotificationModal("File downloaded successfully!", 'success');
		addButtonFeedback(button, true);
	} catch (error) {
		console.error("Error downloading file:", error);
		showNotificationModal("Error downloading file. Please try again.", 'error');
		addButtonFeedback(button, false);
	}
}

window.downloadFile = downloadFile;
window.copyToClipboard = copyToClipboard;
window.emailFile = emailFile;
window.createUnsdgJson = createUnsdgJson;
window.showNotificationModal = showNotificationModal;
window.closeNotificationModal = closeNotificationModal;