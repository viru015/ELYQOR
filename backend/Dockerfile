FROM eclipse-temurin:21-jre
WORKDIR /app
COPY target/backend-1.0.0-MVP.jar app.jar
EXPOSE 8080
ENTRYPOINT ["java", "-jar", "/app/app.jar"]
