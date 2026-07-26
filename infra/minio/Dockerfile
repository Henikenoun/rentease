ARG MINIO_MC_IMAGE=quay.io/minio/mc:RELEASE.2025-08-13T08-35-41Z

FROM ${MINIO_MC_IMAGE} AS minio-client

FROM alpine:3.22.1

RUN apk add --no-cache ca-certificates

COPY --from=minio-client /usr/bin/mc /usr/local/bin/mc
COPY init.sh policy.template.json /opt/rentease-minio/

ENV HOME=/tmp \
    MC_CONFIG_DIR=/tmp/.mc

USER 10001:10001

ENTRYPOINT ["/bin/sh", "/opt/rentease-minio/init.sh"]
