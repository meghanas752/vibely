// Shrink an image in the browser before uploading.
// maxWidth 1080 = normal photo, maxWidth 16 = tiny blurred preview.
export async function resizeImage(file, maxWidth, quality = 0.8) {
  const bitmap = await createImageBitmap(file)
  const scale = Math.min(1, maxWidth / bitmap.width)

  const canvas = document.createElement('canvas')
  canvas.width = Math.round(bitmap.width * scale)
  canvas.height = Math.round(bitmap.height * scale)
  canvas.getContext('2d').drawImage(bitmap, 0, 0, canvas.width, canvas.height)

  // Convert the canvas to a JPEG file
  return new Promise((resolve) => canvas.toBlob(resolve, 'image/jpeg', quality))
}