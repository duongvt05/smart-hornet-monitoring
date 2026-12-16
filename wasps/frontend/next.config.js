/** @type {import('next').NextConfig} */
const nextConfig = {
  eslint: {
    ignoreDuringBuilds: true,
  },
  images: { unoptimized: true },
  // Các trang cũ đã được gộp: giữ đường dẫn cũ còn dùng được
  async redirects() {
    return [
      { source: "/map", destination: "/live-detection", permanent: false },
      { source: "/live-demo", destination: "/live-detection", permanent: false },
      // Nhật ký đã gộp vào trang Phân tích (giữ nguyên ?id=, ?species=, ?station=)
      { source: "/alerts", destination: "/analytics", permanent: false },
    ];
  },
};

module.exports = nextConfig;
