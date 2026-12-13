* Proxy the API through next.js . Browsers sometimes treat auth cookie as third party cookie and block those. Next.js forwards /api to Express.

* Uploads go through the API in memory and are processed in-process. In production I'd use presigned S3 uploads, a job queue with retries, and a short lifecycle rule (or immediate deletion) on raw files, so the privacy guarantee still holds.