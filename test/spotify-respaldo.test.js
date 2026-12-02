import test from 'node:test';
import assert from 'node:assert/strict';
import axios from 'axios';
import { downloadSpotifyTrack } from '../cmds/downloads/spotify.js';

test('Spotify usa respaldo si Gus devuelve 404 y valida el audio', async () => {
  const old = axios.get;
  const seen = [];
  axios.get = async (url) => {
    seen.push(url);
    if (url.includes('gus-api')) throw new Error('404 SIN_DATOS');
    if (url.includes('izuka-api')) return { data: { status: true, result: { download_url: 'https://audio.example/song.mp3' } } };
    if (url === 'https://audio.example/song.mp3') return { data: Buffer.alloc(21000), headers: { 'content-type': 'audio/mpeg' } };
    throw new Error('unexpected');
  };
  try {
    const result = await downloadSpotifyTrack('https://open.spotify.com/track/example', { verificarAudio: true });
    assert.equal(result.provider, 'Izuka Spotify');
    assert.equal(result.audio.length, 21000);
    assert.equal(seen.length, 3);
  } finally { axios.get = old; }
});

test('Spotify no entrega un JSON o enlace roto como audio', async () => {
  const old = axios.get;
  axios.get = async (url) => {
    if (url.includes('gus-api')) return { data: { ok: true, data: { descarga: 'https://audio.example/broken' } } };
    if (url.includes('audio.example')) return { data: Buffer.alloc(21000), headers: { 'content-type': 'application/json' } };
    throw new Error('no disponible');
  };
  try { assert.equal(await downloadSpotifyTrack('https://open.spotify.com/track/example', { verificarAudio: true }), null); }
  finally { axios.get = old; }
});
