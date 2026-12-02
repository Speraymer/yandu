export default {
  fetch(request, env) {
    return env.PROGRESS.fetch(request);
  }
};
