// ImageKit.io server-side configuration
import ImageKitNode from 'imagekit';

let imagekitInstance;

function getImageKit() {
    if (imagekitInstance) {
        return imagekitInstance;
    }

    if (!process.env.IMAGEKIT_PRIVATE_KEY) {
        throw new Error('IMAGEKIT_PRIVATE_KEY is not set in environment variables');
    }

    imagekitInstance = new ImageKitNode({
        publicKey: process.env.VITE_IMAGEKIT_PUBLIC_KEY || 'public_QFQEuP+ShqiF2APVChm9jaN2+dU=',
        privateKey: process.env.IMAGEKIT_PRIVATE_KEY,
        urlEndpoint: process.env.VITE_IMAGEKIT_URL_ENDPOINT || 'https://ik.imagekit.io/your-id',
    });

    console.log('📸 ImageKit Server initialized');
    return imagekitInstance;
}

// Generate authentication parameters for client-side uploads
export function getAuthenticationParameters() {
    const imagekit = getImageKit();
    return imagekit.getAuthenticationParameters();
}

// Upload file to ImageKit
export async function uploadFile({ file, fileName, folder = 'bodh-script-club' }) {
    const imagekit = getImageKit();

    try {
        const result = await imagekit.upload({
            file,
            fileName,
            folder,
            useUniqueFileName: true,
        });

        console.log('✅ Image uploaded to ImageKit:', result.url);
        return result;
    } catch (error) {
        console.error('ImageKit upload error:', error);
        throw error;
    }
}

// Delete file from ImageKit
export async function deleteFile(fileId) {
    const imagekit = getImageKit();

    try {
        await imagekit.deleteFile(fileId);
        console.log('🗑️ Image deleted from ImageKit:', fileId);
    } catch (error) {
        console.error('ImageKit delete error:', error);
        throw error;
    }
}

export default getImageKit;
