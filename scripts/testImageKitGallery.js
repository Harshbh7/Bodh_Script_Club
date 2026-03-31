import 'dotenv/config';
import ImageKitNode from 'imagekit';

const imagekit = new ImageKitNode({
    publicKey: process.env.VITE_IMAGEKIT_PUBLIC_KEY || 'public_QFQEuP+ShqiF2APVChm9jaN2+dU=',
    privateKey: process.env.IMAGEKIT_PRIVATE_KEY,
    urlEndpoint: process.env.VITE_IMAGEKIT_URL_ENDPOINT || 'https://ik.imagekit.io/your-id',
});

async function run() {
    try {
        const result = await imagekit.listFiles({
            path: '/gallery',
            limit: 10
        });
        console.log("Found:", result.length);
        console.log(JSON.stringify(result, null, 2));
    } catch (e) {
        console.error(e);
    }
}
run();
