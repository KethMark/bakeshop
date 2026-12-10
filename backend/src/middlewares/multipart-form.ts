import type { RequestHandler } from "express";
import multer from "multer";

// Reads a multipart form with the given multer reader (e.g. .single("image")).
// Answers 415 for other content types, 413 for a file over the size limit,
// and 400 with fieldsMessage for anything else multer rejects.
export function multipartForm(
  read: RequestHandler,
  fieldsMessage: string,
): RequestHandler {
  return (req, res, next) => {
    if (!req.is("multipart/form-data")) {
      res.status(415).json({ message: "Use multipart/form-data." });
      return;
    }

    read(req, res, (error: unknown) => {
      if (!error) {
        next();
        return;
      }

      if (
        error instanceof multer.MulterError &&
        error.code === "LIMIT_FILE_SIZE"
      ) {
        res.status(413).json({ message: "Choose an image smaller than 5 MiB." });
        return;
      }

      res.status(400).json({ message: fieldsMessage });
    });
  };
}
