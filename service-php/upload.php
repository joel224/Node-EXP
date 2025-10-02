<?php
// Suppress all errors and warnings from breaking the JSON output
error_reporting(0);
// Ensure the output is clean
if (ob_get_level() > 0) {
    ob_end_clean();
}

header('Content-Type: application/json');

$uploadDir = 'uploads/';
$allowedExtensions = ['jpg', 'jpeg', 'png', 'gif', 'pdf', 'svg', 'txt'];
$maxFileSize = 10 * 1024 * 1024; // 10MB

function send_json_response($success, $message, $data = []) {
    if (ob_get_level() > 0) {
        ob_end_clean();
    }
    http_response_code($success ? 200 : 400); // Use appropriate HTTP status codes
    echo json_encode(['success' => $success, 'message' => $message] + $data);
    exit;
}

if ($_SERVER['REQUEST_METHOD'] !== 'POST') {
    send_json_response(false, 'Invalid request method. Only POST is allowed.');
}

if (!isset($_FILES['file'])) {
    send_json_response(false, 'No file uploaded.');
}

$file = $_FILES['file'];

if ($file['error'] !== UPLOAD_ERR_OK) {
    send_json_response(false, 'File upload failed with error code: ' . $file['error']);
}

if ($file['size'] > $maxFileSize) {
    send_json_response(false, 'File size exceeds the maximum allowed size of 10MB.');
}

$fileExtension = strtolower(pathinfo($file['name'], PATHINFO_EXTENSION));
if (!in_array($fileExtension, $allowedExtensions)) {
    send_json_response(false, 'Invalid file extension. Allowed extensions are: ' . implode(', ', $allowedExtensions));
}

if (!is_dir($uploadDir)) {
    if (!mkdir($uploadDir, 0777, true)) {
        send_json_response(false, 'Failed to create uploads directory.');
    }
}

$fileName = uniqid(rand(), true) . '.' . $fileExtension;
$filePath = $uploadDir . $fileName;

if (move_uploaded_file($file['tmp_name'], $filePath)) {
    send_json_response(true, 'File uploaded successfully!', ['filePath' => $filePath]);
} else {
    send_json_response(false, 'Error moving uploaded file to the destination.');
}

?>
