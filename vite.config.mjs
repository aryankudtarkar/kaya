import tailwind from "@tailwindcss/vite";
export default {
  resolve: { alias: { "@": new URL("./src", import.meta.url).pathname } },
  plugins: [tailwind()],
  build: {
    rollupOptions: {
      input: {
        entry: "index.html",
        home: "home.html",
        demo: "app.html",
        workspace: "workspace.html",
      },
    },
  },
};
