import proxy from "express-http-proxy";
import type { Request } from "express";


export const proxyWithHeaders = (
    serviceUrl: string,
    pathPrefix?: string,
    pathResolver?: (req: Request) => string,
    limit = "1mb"
) => {

    return proxy(
        serviceUrl,
        {
            limit,
            ...(pathResolver ? { proxyReqPathResolver: pathResolver } : pathPrefix ? { proxyReqPathResolver: (req: Request) => `${pathPrefix}${req.url}` } : {}),

            proxyReqOptDecorator: (
                proxyReqOpts,
                srcReq: Request
            ) => {


                if (srcReq.user) {

                    proxyReqOpts.headers = {
                        ...proxyReqOpts.headers,

                        "x-user-id":
                            srcReq.user.userId.toString(),

                        "x-user-email":
                            srcReq.user.email,

                        "x-user-name":
                            srcReq.user.name,

                        "x-user-role":
                            srcReq.user.role,

                    };

                }


                return proxyReqOpts;

            }

        }
    );

};
