import { menuAlquiler } from "./alquiler-lib.js";
export default {
  name: "alquilar", aliases: ["planes","rentar","precio"],
  category: "planes", description: "Ver planes de alquiler",
  async handler(sock, ctx){ return menuAlquiler(); }
};
