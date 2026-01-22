import cv2

# Read the input image
input_image = 'input.jpg'  # replace with your uploaded file
img = cv2.imread(input_image)

# Convert to grayscale
gray = cv2.cvtColor(img, cv2.COLOR_BGR2GRAY)

# Save the output image
output_image = 'output.jpg'
cv2.imwrite(output_image, gray)

print(f"Grayscale image saved as {output_image}")
