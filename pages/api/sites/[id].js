import { deleteSite, getSite, updateSite } from "../../../lib/db";

export default function handler(request, response) {
  const id = Number(request.query.id);

  if (!Number.isInteger(id)) {
    response.status(400).json({ message: "Invalid site id" });
    return;
  }

  if (request.method === "GET") {
    const site = getSite(id);
    if (!site) {
      response.status(404).json({ message: "Site not found" });
      return;
    }
    response.status(200).json({ site });
    return;
  }

  if (request.method === "PUT") {
    const site = updateSite(id, request.body);
    if (!site) {
      response.status(404).json({ message: "Site not found" });
      return;
    }
    response.status(200).json({ site });
    return;
  }

  if (request.method === "DELETE") {
    deleteSite(id);
    response.status(204).end();
    return;
  }

  response.setHeader("Allow", ["GET", "PUT", "DELETE"]);
  response.status(405).json({ message: "Method not allowed" });
}
