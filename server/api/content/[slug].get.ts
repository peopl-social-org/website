import { createError, defineHandler, getRouterParam } from "nuxt/server";

import { content } from "../../utils/content";

export default defineHandler(async (event) => {
  const slug = getRouterParam(event, "slug");

  if (!slug || !/^[a-z0-9-]+$/i.test(slug)) {
    throw createError({
      statusCode: 404,
      statusMessage: "Content page not found",
    });
  }

  if (import.meta.dev) {
    await content.refresh();
  }

  const page = await content.get(`/${slug}`);

  if (!page) {
    throw createError({
      statusCode: 404,
      statusMessage: "Content page not found",
    });
  }

  return page;
});
