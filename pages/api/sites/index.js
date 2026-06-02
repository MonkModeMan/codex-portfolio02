import { createSite, listSites } from "../../../lib/db";

export default function handler(request, response) {
  if (request.method === "GET") {
    response.status(200).json({ sites: listSites() });
    return;
  }

  if (request.method === "POST") {
    response.status(201).json({ site: createSite() });
    return;
  }

  response.setHeader("Allow", ["GET", "POST"]);
  response.status(405).json({ message: "Method not allowed" });
}
