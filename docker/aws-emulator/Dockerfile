# syntax=docker/dockerfile:1
# There is no official AWS Emulator image, so this one is built from the RPM. The version, its checksum and the base
# image digest are pinned. Change them in a pull request of their own, along with the image tag in docker-compose.yml.

# The package stays in its own stage and is only mounted below, so its layer never reaches the final image.
FROM scratch AS package
ARG EMULATOR_VERSION=1.0.1421
ADD --checksum=sha256:35978a578897b55da4e8fcbf22c1e3b2d9804829c1cf5b02416cabef431d2e47 \
    https://downloads.aws.com/aws-emulator/packages/aws-emulator/LTS/aws-emulator-${EMULATOR_VERSION}-1-x86_64.rpm \
    /aws-emulator.rpm

FROM public.ecr.aws/amazonlinux/amazonlinux:2023-minimal@sha256:115cd96018a95d1e173735e9f947986b0fe2bd6015e4e3f6e9dea9130f303c65
RUN --mount=type=bind,from=package,source=/aws-emulator.rpm,target=/tmp/aws-emulator.rpm \
    rpm -i /tmp/aws-emulator.rpm && mkdir -p /home/emulator && chown 1000 /home/emulator
USER 1000
ENV HOME=/home/emulator EMULATOR_BIND_ADDRESS=0.0.0.0 EMULATOR_TELEMETRY=off
ENTRYPOINT ["aws-emulator"]
