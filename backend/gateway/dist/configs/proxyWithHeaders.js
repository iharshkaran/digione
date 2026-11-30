import proxy from "express-http-proxy";
export const proxyWithHeaders = (serviceUrl, pathPrefix, pathResolver, limit = "1mb") => {
    return proxy(serviceUrl, {
        limit,
        ...(pathResolver ? { proxyReqPathResolver: pathResolver } : pathPrefix ? { proxyReqPathResolver: (req) => `${pathPrefix}${req.url}` } : {}),
        proxyReqOptDecorator: (proxyReqOpts, srcReq) => {
            if (srcReq.user) {
                proxyReqOpts.headers = {
                    ...proxyReqOpts.headers,
                    "x-user-id": srcReq.user.userId.toString(),
                    "x-user-email": srcReq.user.email,
                    "x-user-name": srcReq.user.name,
                    "x-user-role": srcReq.user.role,
                };
            }
            return proxyReqOpts;
        }
    });
};
