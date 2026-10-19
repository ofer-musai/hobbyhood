import { useEffect } from 'react'
import { useMap } from 'react-leaflet'
import { maplibreGL } from '@maplibre/maplibre-gl-leaflet'
import { setWorkerUrl, type StyleSpecification } from 'maplibre-gl'
import mapLibreWorkerUrl from 'maplibre-gl/dist/maplibre-gl-worker.mjs?worker&url'
import 'maplibre-gl/dist/maplibre-gl.css'

setWorkerUrl(mapLibreWorkerUrl)

const style: StyleSpecification = {
    version: 8,
    sources: {
        openmaptiles: { type: 'vector', url: 'https://tiles.openfreemap.org/planet' },
    },
    layers: [
        { id: 'background', type: 'background', paint: { 'background-color': '#f2f4ec' } },
        {
            id: 'landcover',
            type: 'fill',
            source: 'openmaptiles',
            'source-layer': 'landcover',
            paint: { 'fill-color': '#d7e6c6', 'fill-opacity': 0.7 },
        },
        {
            id: 'parks',
            type: 'fill',
            source: 'openmaptiles',
            'source-layer': 'park',
            paint: { 'fill-color': '#bedba9' },
        },
        {
            id: 'water',
            type: 'fill',
            source: 'openmaptiles',
            'source-layer': 'water',
            paint: { 'fill-color': '#9ed2e3' },
        },
        {
            id: 'rivers',
            type: 'line',
            source: 'openmaptiles',
            'source-layer': 'waterway',
            filter: ['==', ['get', 'class'], 'river'],
            paint: { 'line-color': '#9ed2e3', 'line-width': 2 },
        },
        {
            id: 'local-roads',
            type: 'line',
            source: 'openmaptiles',
            'source-layer': 'transportation',
            minzoom: 12,
            filter: ['match', ['get', 'class'], ['secondary', 'tertiary', 'minor'], true, false],
            layout: { 'line-cap': 'round', 'line-join': 'round' },
            paint: {
                'line-color': '#c4cdbb',
                'line-opacity': 0.85,
                'line-width': ['interpolate', ['linear'], ['zoom'], 12, 0.6, 16, 1.5, 20, 4],
            },
        },
        {
            id: 'major-roads',
            type: 'line',
            source: 'openmaptiles',
            'source-layer': 'transportation',
            filter: ['match', ['get', 'class'], ['motorway', 'trunk', 'primary'], true, false],
            layout: { 'line-cap': 'round', 'line-join': 'round' },
            paint: {
                'line-color': '#ffffff',
                'line-opacity': 0.85,
                'line-width': ['interpolate', ['linear'], ['zoom'], 10, 1, 16, 4, 20, 8],
            },
        },
    ],
}

const MinimalMapLayer = () => {
    const map = useMap()
    useEffect(() => {
        const layer = maplibreGL({ style }).addTo(map)
        return () => {
            map.removeLayer(layer)
        }
    }, [map])
    return null
}

export default MinimalMapLayer
