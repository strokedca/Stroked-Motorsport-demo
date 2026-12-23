import {eventFileResponse} from '../../../lib/public-events.mjs';
export const onRequestGet = ({request,params}) => eventFileResponse(request, params.id, params.file);
