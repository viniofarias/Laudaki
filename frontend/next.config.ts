import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  /* config options here */
  cacheComponents: true,
  partialPrefetching: true,
  logging: {
    // O padrão do `next dev` escreve no terminal os argumentos das Server Actions, inclusive a senha do login.
    serverFunctions: false,
  },
};

export default nextConfig;
