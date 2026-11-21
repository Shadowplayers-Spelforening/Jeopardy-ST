import Autoloader from "./_Autoloader.js";

export default class Question extends Autoloader{

	static Type = {
		DailyDouble : 'DailyDouble',
		Regular : 'Regular',
		Final : 'Final',
	};

	static FileTypes = {
		Sound : ["ogg", "mp3"],
		Image : ["png", "jpg", "webp"],
	};

	id = "";
	question = "";			// May be set to file://<FileType> where FileType is a key from FileTypes (Sound/Image) 
	answer = "";
	allowLowercase = false;		// Don't auto captialize question
	
	_value = 0;				// Question value. Cached by game
	_category = null;		// This is only set when the question belongs to a category

	constructor( data, category ){
		super(data);
		
		this.id = crypto.randomUUID();
		this.autoLoad(data);

		this._category = category;

	}

	isValid(){
		return this.question.length > 0 && this.answer.length > 0;
	}

	dump(){
		return {
			id : this.id,
			question : this.question,
			answer : this.answer,
			allowLowercase : this.allowLowercase,
		};
	}

	isMediaQuestion(){
		return this.question.startsWith('file://');
	}

	// Note: Quick check. Use isMediaQuestion first!
	getMediaType(){
		return this.question.substring(7);
	}

	isImageQuestion(){
		return this.isMediaQuestion() && this.getMediaType() === 'Image';
	}

	isSoundQuestion(){
		return this.isMediaQuestion() && this.getMediaType() === 'Sound';
	}

	async getFile(){

		console.log("Getting file", this);
		const dir = await this._category.getDirectory();

		try{
			const exact = await dir.getFileHandle(this.id);
			return await exact.getFile();
		}
		catch( error ){
			if( !error || (error.name !== "NotFoundError" && error.name !== "NotFound") )
				throw error;
		}
		return null;

	}

	async getFileUrl(){

		let out = this._category.objectUrls.get(this.id);
		if( !out ){
			const file = await this.getFile();
			if( !file )
				return null;

			out = URL.createObjectURL(file);
			this._category.objectUrls.set(this.id, out);

		}

		return out;

	}
	
	async deleteFile(){
		
		try{
			const dir = await this._category.getDirectory(false);
			await dir.removeEntry(this.id);
		}
		catch( error ){
			if( !error || (error.name !== "NotFoundError" && error.name !== "NotFound") )
				throw error;
		}

		if( this.question.startsWith("file://") )
			this.question = "";
		return true;

	}

	async uploadFile( file ){

		if( !file )
			throw new Error("No file was provided");

		let type = null;
		const name = typeof file.name === "string" ? file.name : "";
		const extension = Question.getFileExtension(name);
		const mime = typeof file.type === "string" ? file.type.toLowerCase() : "";

		for( const [fileType, extensions] of Object.entries(Question.FileTypes) ){
			if( extensions.includes(extension) ){
				type = fileType;
				break;
			}
		}

		if( !type ){

			if( mime.startsWith("image/") )
				type = "Image";
			else if( mime.startsWith("audio/") )
				type = "Sound";

		}

		if( !type )
			throw new Error("Unsupported question file type: ", extension, mime);

		this._categoryId = this._category.id;
		const dir = await this._category.getDirectory(true);
		await this.deleteFile();

		const handle = await dir.getFileHandle(this.id, {create: true});
		const writable = await handle.createWritable();
		await writable.write(file);
		await writable.close();

		this.question = "file://" + type;

	}

	static getFileExtension( name ){
		return name.includes(".") ? name.slice(name.lastIndexOf(".") + 1).toLowerCase() : "";
	}


};

window.Question = Question;
