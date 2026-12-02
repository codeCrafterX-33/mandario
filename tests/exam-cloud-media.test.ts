import assert from 'node:assert/strict';
import test from 'node:test';
import { createHash } from 'node:crypto';
import assets from '../content/exam-cloud-media.json';
import { examCloudMediaUrl } from '../lib/exam-cloud-media';

test('cloud delivery signs only registered media and never exposes the secret', () => {
 const entry=Object.entries(assets)[0] as [string,{publicId:string;version:number;format:string}]|undefined;
 assert.ok(entry,'The published Cloudinary manifest must not be empty');
 const [url,asset]=entry;
 const [slug,file]=url.split('/').slice(-2);
 const oldCloud=process.env.CLOUDINARY_CLOUD_NAME;const oldSecret=process.env.CLOUDINARY_API_SECRET;
 process.env.CLOUDINARY_CLOUD_NAME='test-cloud';process.env.CLOUDINARY_API_SECRET='test-secret';
 try {
 const signed=examCloudMediaUrl(slug,file)!;
 const signature=createHash('sha1').update(`${asset.publicId}.${asset.format}test-secret`).digest('base64url').slice(0,8);
 assert.equal(signed,`https://res.cloudinary.com/test-cloud/image/authenticated/s--${signature}--/v${asset.version}/${asset.publicId}.${asset.format}`);
 assert.equal(signed.includes('test-secret'),false);
 assert.equal(examCloudMediaUrl(slug,'answers.pdf'),null);
 assert.equal(examCloudMediaUrl('../../anything',file),null);
 }finally{
 if(oldCloud===undefined)delete process.env.CLOUDINARY_CLOUD_NAME;else process.env.CLOUDINARY_CLOUD_NAME=oldCloud;
 if(oldSecret===undefined)delete process.env.CLOUDINARY_API_SECRET;else process.env.CLOUDINARY_API_SECRET=oldSecret;
 }
});
