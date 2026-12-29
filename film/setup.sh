#!/bin/bash
# A Colab T4: Chrome, and the NVIDIA driver where Chrome looks for it.
N=/usr/lib64-nvidia
mkdir -p /etc/vulkan/icd.d /usr/share/glvnd/egl_vendor.d
echo "{\"file_format_version\":\"1.0.0\",\"ICD\":{\"library_path\":\"$N/libGLX_nvidia.so.0\",\"api_version\":\"1.4.312\"}}" > /etc/vulkan/icd.d/nvidia_icd.json
echo "{\"file_format_version\":\"1.0.0\",\"ICD\":{\"library_path\":\"$N/libEGL_nvidia.so.0\"}}" > /usr/share/glvnd/egl_vendor.d/10_nvidia.json
ls $N | grep -E "GLX_nvidia|glvkspirv|glcore|EGL_nvidia|glsi|rtcore" | tr '\n' ' '; echo
ls /dev | grep nvidia | tr '\n' ' '; echo
[ -x "$(command -v vulkaninfo)" ] || apt-get -qq install -y vulkan-tools libvulkan1 > /dev/null 2>&1
export LD_LIBRARY_PATH=$N:$LD_LIBRARY_PATH
vulkaninfo --summary 2>&1 | grep -E "deviceName|driverInfo|ERROR" | head -6
