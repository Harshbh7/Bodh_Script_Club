// Utility functions for image upload with compression
import imageCompression from 'browser-image-compression';

/**
 * Compress image before upload
 * @param {File} file - Image file to compress
 * @param {Object} options - Compression options
 * @returns {Promise<File>} Compressed image file
 */
export async function compressImage(file, options = {}) {
    const defaultOptions = {
        maxSizeMB: 1,
        maxWidthOrHeight: 1920,
        useWebWorker: true,
        fileType: 'image/jpeg',
        ...options,
    };

    try {
        console.log('🗜️ Compressing image:', file.name, `(${(file.size / 1024 / 1024).toFixed(2)} MB)`);
        const compressedFile = await imageCompression(file, defaultOptions);
        console.log('✅ Compressed:', compressedFile.name, `(${(compressedFile.size / 1024 / 1024).toFixed(2)} MB)`);
        return compressedFile;
    } catch (error) {
        console.error('Compression error:', error);
        return file; // Return original if compression fails
    }
}

/**
 * Convert file to base64
 * @param {File} file - File to convert
 * @returns {Promise<string>} Base64 encoded string
 */
export function fileToBase64(file) {
    return new Promise((resolve, reject) => {
        const reader = new FileReader();
        reader.readAsDataURL(file);
        reader.onload = () => resolve(reader.result);
        reader.onerror = error => reject(error);
    });
}

/**
 * Upload image to ImageKit.io
 * @param {File} file - Image file to upload
 * @param {Object} options - Upload options
 * @returns {Promise<Object>} Upload result with URL
 */
export async function uploadToImageKit(file, options = {}) {
    const {
        folder = 'bodh-script-club',
        compress = true,
        compressionOptions = {},
    } = options;

    try {
        // Compress image if needed
        const fileToUpload = compress ? await compressImage(file, compressionOptions) : file;

        // Get authentication parameters from backend
        const authResponse = await fetch('/api/imagekit-auth');
        if (!authResponse.ok) {
            throw new Error('Failed to get ImageKit authentication');
        }
        const authParams = await authResponse.json();

        // Create FormData
        const formData = new FormData();
        formData.append('file', fileToUpload);
        formData.append('fileName', fileToUpload.name);
        formData.append('folder', folder);
        formData.append('useUniqueFileName', 'true');
        formData.append('signature', authParams.signature);
        formData.append('expire', authParams.expire);
        formData.append('token', authParams.token);
        formData.append('publicKey', import.meta.env.VITE_IMAGEKIT_PUBLIC_KEY);

        // Upload to ImageKit
        // Fix: Use the global upload endpoint, not the URL endpoint
        // Fix: Use FormData for multipart/form-data upload (browser sets boundary automatically)
        const uploadResponse = await fetch(`https://upload.imagekit.io/api/v1/files/upload`, {
            method: 'POST',
            body: formData,
        });

        if (!uploadResponse.ok) {
            const error = await uploadResponse.json();
            throw new Error(error.message || 'Upload failed');
        }

        const result = await uploadResponse.json();
        console.log('✅ Image uploaded to ImageKit:', result.url);

        return {
            url: result.url,
            fileId: result.fileId,
            name: result.name,
            thumbnail: result.thumbnailUrl,
        };
    } catch (error) {
        console.error('ImageKit upload error:', error);
        throw error;
    }
}

/**
 * Delete image from ImageKit.io
 * @param {string} fileId - ImageKit file ID
 * @returns {Promise<void>}
 */
export async function deleteFromImageKit(fileId) {
    try {
        const response = await fetch('/api/imagekit-delete', {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
            },
            body: JSON.stringify({ fileId }),
        });

        if (!response.ok) {
            throw new Error('Failed to delete image');
        }

        console.log('🗑️ Image deleted from ImageKit:', fileId);
    } catch (error) {
        console.error('ImageKit delete error:', error);
        throw error;
    }
}

export default {
    compressImage,
    fileToBase64,
    uploadToImageKit,
    deleteFromImageKit,
};
