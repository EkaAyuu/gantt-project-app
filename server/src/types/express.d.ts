declare global {
  namespace Express {
    interface Request {
      /** Diisi middleware `authenticate` setelah token Bearer terverifikasi. */
      userId?: string;
    }
  }
}

export {};
