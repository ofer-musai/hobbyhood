namespace BaseWebApp.Server.Models;

public record GeoBounds(double MinLatitude, double MaxLatitude, double? MinLongitude, double? MaxLongitude);

public static class Geo
{
    private const double EarthRadiusKm = 6371;

    public static double DistanceKm(double fromLatitude, double fromLongitude, double toLatitude, double toLongitude)
    {
        var latitude = Radians(toLatitude - fromLatitude);
        var longitude = Radians(toLongitude - fromLongitude);
        var haversine = Math.Pow(Math.Sin(latitude / 2), 2) + Math.Cos(Radians(fromLatitude)) * Math.Cos(Radians(toLatitude)) * Math.Pow(Math.Sin(longitude / 2), 2);
        return EarthRadiusKm * 2 * Math.Asin(Math.Sqrt(Math.Clamp(haversine, 0, 1)));
    }

    // Conservative box around a circle; longitude is left open near the poles or across the antimeridian.
    public static GeoBounds Bounds(double latitude, double longitude, double radiusKm)
    {
        var angle = radiusKm / EarthRadiusKm;
        var latitudeDelta = Degrees(angle);
        var minLatitude = latitude - latitudeDelta;
        var maxLatitude = latitude + latitudeDelta;
        if (minLatitude <= -90 || maxLatitude >= 90) return new GeoBounds(minLatitude, maxLatitude, null, null);
        var longitudeDelta = Degrees(Math.Asin(Math.Sin(angle) / Math.Cos(Radians(latitude))));
        var minLongitude = longitude - longitudeDelta;
        var maxLongitude = longitude + longitudeDelta;
        return minLongitude < -180 || maxLongitude > 180
            ? new GeoBounds(minLatitude, maxLatitude, null, null)
            : new GeoBounds(minLatitude, maxLatitude, minLongitude, maxLongitude);
    }

    private static double Radians(double degrees) => degrees * Math.PI / 180;
    private static double Degrees(double radians) => radians * 180 / Math.PI;
}
