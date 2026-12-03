/** @type {import('next').NextConfig} */
export default {
  experimental: { serverActions: { bodySizeLimit: '30mb' } },
  poweredByHeader: false,
};
