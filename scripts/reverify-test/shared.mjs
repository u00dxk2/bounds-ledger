// Shared by the parts of scripts/reverify.test.mjs.
export const captureStdout = async (action) => {
  const lines = [];
  const originalLog = console.log;
  console.log = (...values) => {
    lines.push(values.join(" "));
    originalLog(...values);
  };
  try {
    return { result: await action(), lines };
  } finally {
    console.log = originalLog;
  }
};
