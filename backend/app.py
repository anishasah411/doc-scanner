from flask import Flask, request, jsonify
import cv2
import numpy as np
import requests
from pdf2image import convert_from_path
import os
from PIL import Image

app = Flask(__name__)

# --- Convert PDF to image ---
def pdf_to_image(pdf_path):
    pages = convert_from_path(pdf_path, dpi=200)
    return pages[0]  # first page only

# --- Scan / perspective correction ---
def scan_document(image_path):
    img = cv2.imread(image_path)
    orig = img.copy()
    
    gray = cv2.cvtColor(img, cv2.COLOR_BGR2GRAY)
    gray = cv2.GaussianBlur(gray, (5,5), 0)
    edges = cv2.Canny(gray, 75, 200)
    
    contours, _ = cv2.findContours(edges, cv2.RETR_LIST, cv2.CHAIN_APPROX_SIMPLE)
    contours = sorted(contours, key=cv2.contourArea, reverse=True)
    
    doc_cnt = None
    for c in contours:
        peri = cv2.arcLength(c, True)
        approx = cv2.approxPolyDP(c, 0.02 * peri, True)
        if len(approx) == 4:
            doc_cnt = approx
            break
    if doc_cnt is None:
        return image_path  # return original if not found
    
    pts = doc_cnt.reshape(4,2)
    rect = np.zeros((4,2), dtype="float32")
    s = pts.sum(axis=1)
    rect[0] = pts[np.argmin(s)]
    rect[2] = pts[np.argmax(s)]
    diff = np.diff(pts, axis=1)
    rect[1] = pts[np.argmin(diff)]
    rect[3] = pts[np.argmax(diff)]
    
    (tl, tr, br, bl) = rect
    widthA = np.linalg.norm(br-bl)
    widthB = np.linalg.norm(tr-tl)
    maxWidth = max(int(widthA), int(widthB))
    heightA = np.linalg.norm(tr-br)
    heightB = np.linalg.norm(tl-bl)
    maxHeight = max(int(heightA), int(heightB))
    
    dst = np.array([[0,0],[maxWidth-1,0],[maxWidth-1,maxHeight-1],[0,maxHeight-1]], dtype="float32")
    M = cv2.getPerspectiveTransform(rect, dst)
    scanned = cv2.warpPerspective(orig, M, (maxWidth, maxHeight))
    
    output_path = "scanned.jpg"
    cv2.imwrite(output_path, scanned)
    return output_path

# --- Flask route ---
@app.route('/scan', methods=['POST'])
def scan_file():
    file_url = request.json['file_url']
    r = requests.get(file_url)
    
    # save temp file
    temp_path = "temp_file"
    with open(temp_path, 'wb') as f:
        f.write(r.content)
    
    # if PDF, convert to image
    if file_url.lower().endswith(".pdf"):
        img = pdf_to_image(temp_path)
        temp_path = "temp_file.jpg"
        img.save(temp_path)
    
    scanned_path = scan_document(temp_path)
    
    # NOTE: For now, we just return the scanned image as a local path
    # Later we can upload to Firebase
    return jsonify({"scanned_path": scanned_path})

if __name__ == "__main__":
    app.run(debug=True)
