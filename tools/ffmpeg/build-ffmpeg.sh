#!/bin/sh
# Builds the small ffmpeg.exe of EMBER DESKTOP from source, on Linux.
#
# Written again on 27 December 2026: the first script was lost. The options are the
# ones stored in the ffmpeg.exe of 1.2.1 itself (run "ffmpeg -version" to see them).
#
#   tools/ffmpeg/build-ffmpeg.sh <folder with the FFmpeg 7.1.1 source> <folder with the LAME 3.100 source> [work folder]
#
# Needs: make, nasm, mingw-w64. HOST=native builds for this computer instead, as a test.
# FFmpeg: https://ffmpeg.org/releases/ffmpeg-7.1.1.tar.xz
# LAME:   https://sourceforge.net/projects/lame/files/lame/3.100/
set -e
[ -n "$2" ] || { sed -n '2,12s/^# \{0,1\}//p' "$0"; exit 1; }
FF=$(cd "$1" && pwd); LAME=$(cd "$2" && pwd); WORK=${3:-work}
mkdir -p "$WORK"; WORK=$(cd "$WORK" && pwd)
JOBS=${JOBS:-$(nproc 2>/dev/null || echo 2)}
if [ "$HOST" = native ]; then host=; cross=
else
    host=--host=x86_64-w64-mingw32
    cross="--target-os=mingw32 --arch=x86_64 --cross-prefix=x86_64-w64-mingw32- --enable-cross-compile --enable-w32threads"
fi

# every sound format FFmpeg knows, and nothing for pictures
DECODERS=$(tr -s ' \n' ',' <<'LIST' | sed 's/,$//'
aac aac_fixed aac_latm ac3 ac3_fixed acelp_kelvin alac als amrnb amrwb apac ape aptx
aptx_hd atrac1 atrac3 atrac3al atrac3p atrac3pal atrac9 binkaudio_dct binkaudio_rdft
bmv_audio bonk cook dca dfpwm dolby_e dsd_lsbf dsd_msbf dsd_lsbf_planar dsd_msbf_planar
dsicinaudio dss_sp dst eac3 evrc fastaudio ffwavesynth flac ftr g723_1 g729 gsm gsm_ms
hca hcom hdr iac ilbc imc interplay_acm mace3 mace6 metasound misc4 mlp mp1 mp1float mp2
mp2float mp3float mp3 mp3adufloat mp3adu mp3on4float mp3on4 mpc7 mpc8 msnsiren
nellymoser on2avc opus osq paf_audio qcelp qdm2 qdmc qoa ra_144 ra_288 ralf sbc shorten
sipr siren smackaud sonic tak truehd truespeech tta twinvq vmdaudio vorbis wavarc
wavpack wmalossless wmapro wmav1 wmav2 wmavoice ws_snd1 xma1 xma2 pcm_alaw pcm_bluray
pcm_dvd pcm_f16le pcm_f24le pcm_f32be pcm_f32le pcm_f64be pcm_f64le pcm_lxf pcm_mulaw
pcm_s8 pcm_s8_planar pcm_s16be pcm_s16be_planar pcm_s16le pcm_s16le_planar pcm_s24be
pcm_s24daud pcm_s24le pcm_s24le_planar pcm_s32be pcm_s32le pcm_s32le_planar pcm_s64be
pcm_s64le pcm_sga pcm_u8 pcm_u16be pcm_u16le pcm_u24be pcm_u24le pcm_u32be pcm_u32le
pcm_vidc cbd2_dpcm derf_dpcm gremlin_dpcm interplay_dpcm roq_dpcm sdx2_dpcm sol_dpcm
xan_dpcm wady_dpcm adpcm_4xm adpcm_adx adpcm_afc adpcm_agm adpcm_aica adpcm_argo
adpcm_ct adpcm_dtk adpcm_ea adpcm_ea_maxis_xa adpcm_ea_r1 adpcm_ea_r2 adpcm_ea_r3
adpcm_ea_xas adpcm_g722 adpcm_g726 adpcm_g726le adpcm_ima_acorn adpcm_ima_amv
adpcm_ima_alp adpcm_ima_apc adpcm_ima_apm adpcm_ima_cunning adpcm_ima_dat4 adpcm_ima_dk3
adpcm_ima_dk4 adpcm_ima_ea_eacs adpcm_ima_ea_sead adpcm_ima_iss adpcm_ima_moflex
adpcm_ima_mtf adpcm_ima_oki adpcm_ima_qt adpcm_ima_rad adpcm_ima_ssi adpcm_ima_smjpeg
adpcm_ima_wav adpcm_ima_ws adpcm_ms adpcm_mtaf adpcm_psx adpcm_sbpro_2 adpcm_sbpro_3
adpcm_sbpro_4 adpcm_swf adpcm_thp adpcm_thp_le adpcm_vima adpcm_xa adpcm_xmd
adpcm_yamaha adpcm_zork
LIST
)

mkdir -p "$WORK/lame-build" "$WORK/ffmpeg-build"
cd "$WORK/lame-build"
"$LAME/configure" $host --prefix="$WORK/lame" --disable-shared --enable-static --disable-frontend --disable-decoder
make -j$JOBS && make install

cd "$WORK/ffmpeg-build"
"$FF/configure" --prefix="$WORK/out" $cross \
    --disable-autodetect --disable-network --disable-doc --disable-debug --disable-ffplay --disable-ffprobe \
    --disable-avdevice --disable-swscale --disable-encoders --disable-decoders --disable-muxers \
    --disable-hwaccels --disable-bsfs --disable-devices --disable-protocols --disable-filters \
    --enable-libmp3lame --enable-encoder=libmp3lame,pcm_s16le --enable-decoder="$DECODERS" \
    --enable-muxer=mp3,null,wav --enable-protocol=file,pipe \
    --enable-filter=aresample,aformat,anull,abuffer,abuffersink,atrim,asetpts \
    --extra-cflags="-I$WORK/lame/include" --extra-ldflags="-L$WORK/lame/lib -static" --pkg-config=true
make -j$JOBS && make install
echo "Done: $WORK/out/bin. Put ffmpeg.exe into src-tauri/resources/ffmpeg/"
