const ACTIVE_KEY = "ui_active_target_v1";
const ELAPSED_KEY = "ui_elapsed_targets_v1";

const HEADERS = {
  "Cache-Control": "no-store",
  "X-Robots-Tag": "noindex, nofollow, noarchive"
};

function reply(data, status = 200) {
  return Response.json(data, {
    status,
    headers: HEADERS
  });
}

export async function onRequestGet({ env }) {
  try {
    const [activeTargetId, elapsedTargetIds] =
      await Promise.all([
        env.COUNTDOWN.get(ACTIVE_KEY, "json"),
        env.COUNTDOWN.get(ELAPSED_KEY, "json")
      ]);

    return reply({
      activeTargetId,
      elapsedTargetIds
    });
  } catch (error) {
    console.error("读取显示偏好失败", error);
    return reply({ ok: false }, 503);
  }
}

export async function onRequestPost({ env, request }) {
  let data;

  try {
    data = await request.json();
  } catch {
    return reply({ ok: false }, 400);
  }

  if (!data || typeof data !== "object" || Array.isArray(data)) {
    return reply({ ok: false }, 400);
  }

  const keys = Object.keys(data);

  if (
    keys.length === 0 ||
    keys.some(key =>
      key !== "activeTargetId" &&
      key !== "elapsedTargetIds"
    )
  ) {
    return reply({ ok: false }, 400);
  }

  const validId = id =>
    typeof id === "string" &&
    id.length > 0 &&
    id.length <= 256;

  if (
    "activeTargetId" in data &&
    !validId(data.activeTargetId)
  ) {
    return reply({ ok: false }, 400);
  }

  if (
    "elapsedTargetIds" in data &&
    (
      !Array.isArray(data.elapsedTargetIds) ||
      data.elapsedTargetIds.length > 1000 ||
      !data.elapsedTargetIds.every(validId)
    )
  ) {
    return reply({ ok: false }, 400);
  }

  try {
    const writes = [];

    if ("activeTargetId" in data) {
      writes.push(
        env.COUNTDOWN.put(
          ACTIVE_KEY,
          JSON.stringify(data.activeTargetId)
        )
      );
    }

    if ("elapsedTargetIds" in data) {
      writes.push(
        env.COUNTDOWN.put(
          ELAPSED_KEY,
          JSON.stringify([...new Set(data.elapsedTargetIds)])
        )
      );
    }

    await Promise.all(writes);

    return reply({ ok: true });
  } catch (error) {
    console.error("保存显示偏好失败", error);
    return reply({ ok: false }, 503);
  }
}
