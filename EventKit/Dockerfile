# ---- Giai đoạn 1: biên dịch ----
FROM maven:3.9-eclipse-temurin-17 AS build
WORKDIR /src
COPY pom.xml .
RUN mvn -q -B dependency:go-offline
COPY src ./src
RUN mvn -q -B package -DskipTests

# ---- Giai đoạn 2: chạy ----
FROM eclipse-temurin:17-jre
RUN useradd --system --create-home --uid 10001 app
WORKDIR /app
COPY --from=build /src/target/*.jar app.jar
RUN mkdir -p /app/uploads && chown -R app:app /app
USER app
ENV JAVA_TOOL_OPTIONS="-XX:MaxRAMPercentage=75"
EXPOSE 8082
ENTRYPOINT ["java", "-jar", "/app/app.jar"]
