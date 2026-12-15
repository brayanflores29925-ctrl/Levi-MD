import { menuAlquiler } from "./alquiler-lib.js";
export default {
  name: "alquilar", aliases: ["planes","rentar","precio"],
  category: "renta", description: "Ver planes de alquiler",
  async handler(sock, ctx){ return menuAlquiler(); }
};
